package handler

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	jobshandler "tajfroid-mobile/handlers/jobs"
	"tajfroid-mobile/lib"
)

type jobPartBody struct {
	ID       string `json:"id"` // client idempotency key / consumption id
	ClientID string `json:"clientId"`
	JobID    string `json:"jobId"`
	SKU      string `json:"sku"`
	Name     string `json:"name"`
	Quantity int    `json:"quantity"`
	Source   string `json:"source"`
}

// Handler consumes a spare part from the van depot and records it on the job
// card. The client-supplied id makes a replayed offline PUT/POST a no-op, and
// COALESCE keeps catalog rows with a NULL stock readable.
func Handler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var body jobPartBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "invalid body", http.StatusBadRequest)
		return
	}
	body.SKU = strings.TrimSpace(body.SKU)
	if body.SKU == "" || body.Quantity < 1 || body.Quantity > 1000 {
		http.Error(w, "valid sku and quantity between 1 and 1000 are required", http.StatusBadRequest)
		return
	}
	db := lib.NewTurso()
	if body.ID != "" {
		if replay, err := db.Execute("SELECT id FROM job_parts WHERE id = ?", lib.Text(body.ID)); err == nil && len(replay.Rows) > 0 {
			lib.WriteJSON(w, http.StatusCreated, map[string]interface{}{"id": body.ID, "idempotent": true})
			return
		}
	} else {
		http.Error(w, "id required", http.StatusBadRequest)
		return
	}
	exists, err := jobshandler.JobExists(db, body.JobID)
	if err != nil || !exists {
		http.Error(w, "job not found", http.StatusNotFound)
		return
	}
	catalog, err := db.Execute("SELECT COALESCE(name,''), COALESCE(stock,0) FROM catalog WHERE sku = ?", lib.Text(body.SKU))
	if err != nil || len(catalog.Rows) == 0 {
		http.Error(w, "spare part not found", http.StatusNotFound)
		return
	}
	available := lib.ToInt64(catalog.Rows[0][1])
	if available < int64(body.Quantity) {
		lib.WriteJSON(w, http.StatusConflict, map[string]interface{}{
			"error": "insufficient stock in van depot", "currentStock": available,
		})
		return
	}
	name := strings.TrimSpace(body.Name)
	if name == "" {
		name = lib.ToString(catalog.Rows[0][0])
	}
	source := strings.TrimSpace(body.Source)
	if source == "" {
		source = "van_depot"
	}
	now := time.Now().Unix()
	remaining := available - int64(body.Quantity)
	_, err = db.ExecuteBatch(r.Context(),
		lib.TursoStmt{
			SQL:  "UPDATE catalog SET stock = COALESCE(stock,0) - ? WHERE sku = ?",
			Args: []lib.TursoArg{lib.Int(int64(body.Quantity)), lib.Text(body.SKU)},
		},
		lib.TursoStmt{
			SQL: `INSERT INTO job_parts
				(id, job_id, sku, name, quantity, source, consumed_at, created_at)
				VALUES (?,?,?,?,?,?,?,?)`,
			Args: []lib.TursoArg{
				lib.Text(body.ID), lib.Text(body.JobID), lib.Text(body.SKU),
				lib.Text(name), lib.Int(int64(body.Quantity)), lib.Text(source),
				lib.Int(now), lib.Int(now),
			},
		},
		lib.TursoStmt{
			SQL:  "UPDATE jobs SET updated_at = ? WHERE id = ?",
			Args: []lib.TursoArg{lib.Int(now), lib.Text(body.JobID)},
		},
	)
	if err != nil {
		http.Error(w, "could not consume part", http.StatusInternalServerError)
		return
	}
	lib.WriteJSON(w, http.StatusCreated, map[string]interface{}{
		"id": body.ID, "sku": body.SKU, "remainingStock": remaining,
	})
}
