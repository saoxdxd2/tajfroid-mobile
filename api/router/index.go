// Package handler is the single Vercel serverless entry point for the whole
// relay API. Vercel's Hobby plan allows at most 12 functions per deployment,
// so every route is dispatched here through one rewrite:
//
//	/api/(.*) -> /api/router?__route=$1
//
// Handlers themselves live in the top-level handlers/ tree and stay small and
// independently testable.
package handler

import (
	"bytes"
	"context"
	"io"
	"net/http"
	"os"
	"strings"
	"time"

	agentbootstrap "tajfroid-mobile/handlers/agent/bootstrap"
	agentcatalog "tajfroid-mobile/handlers/agent/catalog"
	agentheartbeat "tajfroid-mobile/handlers/agent/heartbeat"
	agentpairing "tajfroid-mobile/handlers/agent/pairing"
	agentscanfile "tajfroid-mobile/handlers/agent/scan_file"
	agentscanstatus "tajfroid-mobile/handlers/agent/scan_status"
	agentscans "tajfroid-mobile/handlers/agent/scans"
	brands "tajfroid-mobile/handlers/brands"
	brandsmanage "tajfroid-mobile/handlers/brands-manage"
	catalog "tajfroid-mobile/handlers/catalog"
	categories "tajfroid-mobile/handlers/categories"
	categoriesmanage "tajfroid-mobile/handlers/categories-manage"
	checks "tajfroid-mobile/handlers/checks"
	checksmanage "tajfroid-mobile/handlers/checks-manage"
	customers "tajfroid-mobile/handlers/customers"
	customersmanage "tajfroid-mobile/handlers/customers-manage"
	devices "tajfroid-mobile/handlers/devices"
	devicesmanage "tajfroid-mobile/handlers/devices-manage"
	expenses "tajfroid-mobile/handlers/expenses"
	expensesmanage "tajfroid-mobile/handlers/expenses-manage"
	finance "tajfroid-mobile/handlers/finance"
	health "tajfroid-mobile/handlers/health"
	invoices "tajfroid-mobile/handlers/invoices"
	invoicesitems "tajfroid-mobile/handlers/invoices-items"
	invoicesmanage "tajfroid-mobile/handlers/invoices-manage"
	jobs "tajfroid-mobile/handlers/jobs"
	jobsmanage "tajfroid-mobile/handlers/jobs-manage"
	jobsparts "tajfroid-mobile/handlers/jobs-parts"
	jobsphotos "tajfroid-mobile/handlers/jobs-photos"
	journal "tajfroid-mobile/handlers/journal"
	pair "tajfroid-mobile/handlers/pair"
	payments "tajfroid-mobile/handlers/payments"
	products "tajfroid-mobile/handlers/products"
	productsmanage "tajfroid-mobile/handlers/products-manage"
	purchases "tajfroid-mobile/handlers/purchases"
	purchasesitems "tajfroid-mobile/handlers/purchases-items"
	purchasesmanage "tajfroid-mobile/handlers/purchases-manage"
	scans "tajfroid-mobile/handlers/scans"
	stock "tajfroid-mobile/handlers/stock"
	suppliers "tajfroid-mobile/handlers/suppliers"
	suppliersmanage "tajfroid-mobile/handlers/suppliers-manage"
	syncapi "tajfroid-mobile/handlers/sync"
	"tajfroid-mobile/lib"
)

// The agent catalog rebuild is the largest legitimate payload (16 MiB); leave
// headroom for JSON overhead while still bounding what one invocation can read.
const maxRequestBodyBytes = 20 << 20

func Handler(w http.ResponseWriter, r *http.Request) {
	// Observability wraps the whole router: request id, one structured log
	// line and a latency sample are emitted even for auth/404 short circuits.
	started := time.Now()
	requestID := lib.RequestID(r)
	w.Header().Set(lib.RequestIDHeader, requestID)
	r = lib.WithRequestID(r, requestID)
	observed := lib.NewStatusWriter(w)
	w = observed

	route := r.URL.Query().Get("__route")
	if route == "" {
		// Local development / direct invocations: derive the route from the
		// path as well so the router stays usable outside Vercel.
		route = strings.TrimPrefix(r.URL.Path, "/api/")
		route = strings.TrimPrefix(route, "router")
		route = strings.TrimPrefix(route, "/")
	}
	route = strings.Trim(route, "/")
	routeLabel := lib.SafeRouteLabel(route)

	defer func() {
		elapsed := time.Since(started)
		status := observed.Status()
		entry := lib.RequestLog{
			Timestamp:     time.Now().UTC().Format(time.RFC3339Nano),
			RequestID:     requestID,
			Route:         routeLabel,
			Method:        lib.SafeMethod(r.Method),
			Status:        status,
			DurationMS:    lib.DurationMS(elapsed),
			ErrorCategory: lib.ErrorCategory(status),
		}
		// Identity is attached below for authenticated routes; public routes
		// simply omit the field.
		if id, ok := lib.IdentityFrom(r); ok && id.Kind != "" {
			entry.AuthKind = id.Kind
		}
		lib.WriteRequestLog(entry)
		lib.DefaultMetrics.Record(routeLabel, status, elapsed)
	}()

	// Last line of defence: a handler bug must never abort the invocation.
	// The panic value is discarded because it can contain row data or tokens.
	defer func() {
		if recover() == nil {
			return
		}
		if !observed.WroteHeader() {
			http.Error(w, "internal server error", http.StatusInternalServerError)
		}
	}()

	// Bound the whole fan-out so a hung Turso call cannot hold a Vercel
	// invocation until the 15s HTTP backstop.
	ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
	defer cancel()
	r = r.WithContext(ctx)

	// Read at most once, with a hard ceiling. Handlers that ignore JSON decode
	// errors must never see a half-parsed oversized body.
	if !boundRequestBody(w, r) {
		return
	}

	// Opt-in observability endpoint. It is intentionally indistinguishable
	// from an unknown route unless the flag is enabled, and it never carries
	// tokens, bodies or free-form route data.
	if route == "metrics" {
		if os.Getenv("OBSERVABILITY_METRICS") != "1" {
			http.NotFound(w, r)
			return
		}
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", http.MethodGet)
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		lib.WriteJSON(w, http.StatusOK, lib.DefaultMetrics.Snapshot())
		return
	}

	// Public endpoints: health is the uptime probe; pair consumes a one-time
	// code; agent/bootstrap only works while no agent is registered. Every
	// other route requires a paired device or agent token.
	switch route {
	case "health", "pair", "agent/bootstrap":
	default:
		id, ok := lib.RequireAuth(w, r)
		if !ok {
			return
		}
		// Handlers reuse the verified identity instead of re-querying tokens.
		r = lib.WithIdentity(r, id)
	}

	// Dynamic agent scan routes: /api/agent/scans/{id}/status|file
	if strings.HasPrefix(route, "agent/scans/") {
		rest := strings.TrimPrefix(route, "agent/scans/")
		if id, ok := strings.CutSuffix(rest, "/status"); ok {
			routeLabel = "agent/scans/:id/status"
			withID(r, id)
			agentscanstatus.Handler(w, r)
			return
		}
		if id, ok := strings.CutSuffix(rest, "/file"); ok {
			routeLabel = "agent/scans/:id/file"
			withID(r, id)
			agentscanfile.Handler(w, r)
			return
		}
	}

	switch route {
	case "health":
		health.Handler(w, r)
	case "pair":
		pair.Handler(w, r)
	case "catalog":
		catalog.Handler(w, r)
	case "scans":
		scans.Handler(w, r)

	case "agent/bootstrap":
		agentbootstrap.Handler(w, r)
	case "agent/catalog":
		agentcatalog.Handler(w, r)
	case "agent/heartbeat":
		agentheartbeat.Handler(w, r)
	case "agent/pairing":
		agentpairing.Handler(w, r)
	case "agent/scans":
		agentscans.Handler(w, r)
	case "agent/scan_status":
		agentscanstatus.Handler(w, r)
	case "agent/scan_file":
		agentscanfile.Handler(w, r)

	case "products":
		products.Handler(w, r)
	case "products/manage":
		productsmanage.Handler(w, r)
	case "stock":
		stock.Handler(w, r)
	case "sync/hlc":
		syncapi.Handler(w, r)
	case "categories":
		categories.Handler(w, r)
	case "categories/manage":
		categoriesmanage.Handler(w, r)
	case "brands":
		brands.Handler(w, r)
	case "brands/manage":
		brandsmanage.Handler(w, r)

	case "customers":
		customers.Handler(w, r)
	case "customers/manage":
		customersmanage.Handler(w, r)
	case "suppliers":
		suppliers.Handler(w, r)
	case "suppliers/manage":
		suppliersmanage.Handler(w, r)

	case "invoices":
		invoices.Handler(w, r)
	case "invoices/manage":
		invoicesmanage.Handler(w, r)
	case "invoices/items":
		invoicesitems.Handler(w, r)
	case "payments":
		payments.Handler(w, r)

	case "purchases":
		purchases.Handler(w, r)
	case "purchases/manage":
		purchasesmanage.Handler(w, r)
	case "purchases/items":
		purchasesitems.Handler(w, r)

	case "jobs":
		jobs.Handler(w, r)
	case "jobs/manage":
		jobsmanage.Handler(w, r)
	case "jobs/photos":
		jobsphotos.Handler(w, r)
	case "jobs/parts":
		jobsparts.Handler(w, r)

	case "checks":
		checks.Handler(w, r)
	case "checks/manage":
		checksmanage.Handler(w, r)
	case "expenses":
		expenses.Handler(w, r)
	case "expenses/manage":
		expensesmanage.Handler(w, r)
	case "finance":
		finance.Handler(w, r)
	case "journal":
		journal.Handler(w, r)
	case "devices":
		devices.Handler(w, r)
	case "devices/manage":
		devicesmanage.Handler(w, r)

	default:
		http.NotFound(w, r)
	}
}

// boundRequestBody caps the request body before any handler sees it. A
// chunked request with no Content-Length is capped by LimitReader as well.
func boundRequestBody(w http.ResponseWriter, r *http.Request) bool {
	if r.Body == nil || r.Body == http.NoBody {
		return true
	}
	if r.ContentLength > maxRequestBodyBytes {
		http.Error(w, "request body too large", http.StatusRequestEntityTooLarge)
		return false
	}
	buf, err := io.ReadAll(io.LimitReader(r.Body, maxRequestBodyBytes+1))
	if err != nil {
		http.Error(w, "unable to read request body", http.StatusBadRequest)
		return false
	}
	if len(buf) > maxRequestBodyBytes {
		http.Error(w, "request body too large", http.StatusRequestEntityTooLarge)
		return false
	}
	r.Body = io.NopCloser(bytes.NewReader(buf))
	return true
}

// withID injects the captured scan id as a query parameter, matching the
// shape the scan_file/scan_status handlers already expect.
func withID(r *http.Request, id string) {
	q := r.URL.Query()
	q.Set("id", id)
	r.URL.RawQuery = q.Encode()
}
