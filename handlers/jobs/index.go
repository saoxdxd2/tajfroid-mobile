package handler

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"tajfroid-mobile/lib"
)

var validJobStatuses = map[string]bool{
	"open": true, "assigned": true, "parts_waiting": true, "resolved": true, "closed": true,
}

// Handler serves the phone's offline-first job list. Every nullable column is
// read through COALESCE (or a nil-safe mapper) so an old/partial row degrades
// to an empty string instead of a typed-nil panic in the JSON encoder.
func Handler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		w.Header().Set("Allow", http.MethodGet)
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	db := lib.NewTurso()
	q := `SELECT id, job_number, COALESCE(customer_name,''), COALESCE(address,''),
		latitude, longitude, COALESCE(equipment_serial,''), status,
		COALESCE(assignee,''), sla_due_at, opened_at,
		CASE WHEN COALESCE(signature_data,'') <> '' THEN 1 ELSE 0 END,
		created_at, updated_at FROM jobs`
	args := []lib.TursoArg{}
	if status := r.URL.Query().Get("status"); status != "" && validJobStatuses[status] {
		q += " WHERE status = ?"
		args = append(args, lib.Text(status))
	}
	q += ` ORDER BY CASE status
		WHEN 'parts_waiting' THEN 0 WHEN 'assigned' THEN 1 WHEN 'open' THEN 2
		WHEN 'resolved' THEN 3 ELSE 4 END,
		COALESCE(sla_due_at, 9223372036854775807), updated_at DESC`

	res, err := db.Execute(q, args...)
	if err != nil {
		http.Error(w, "could not load jobs", http.StatusInternalServerError)
		return
	}
	items := make([]map[string]interface{}, 0, len(res.Rows))
	for _, row := range res.Rows {
		items = append(items, map[string]interface{}{
			"id":              lib.ToString(row[0]),
			"jobNumber":       lib.ToString(row[1]),
			"customerName":    lib.ToString(row[2]),
			"address":         lib.ToString(row[3]),
			"latitude":        jsonFloat(row[4]),
			"longitude":       jsonFloat(row[5]),
			"equipmentSerial": lib.ToString(row[6]),
			"status":          lib.ToString(row[7]),
			"assignee":        lib.ToString(row[8]),
			"slaDueAt":        jsonNullableInt(row[9]),
			"openedAt":        jsonNullableInt(row[10]),
			"hasSignature":    jsonInt(row[11]) == 1,
			"createdAt":       jsonInt(row[12]),
			"updatedAt":       jsonInt(row[13]),
		})
	}
	lib.WriteJSON(w, http.StatusOK, map[string]interface{}{"jobs": items})
}

// LoadDetail is shared by the job detail read and the write handler's response.
// It never returns the signature pixels or photo data URLs: those stay in the
// phone's mutation queue and are only stored on the relay when explicitly sent.
func LoadDetail(db *lib.TursoClient, id string) (map[string]interface{}, error) {
	res, err := db.Execute(`SELECT id, job_number, COALESCE(customer_id,''),
		COALESCE(customer_name,''), COALESCE(address,''), latitude, longitude,
		COALESCE(equipment_serial,''), COALESCE(equipment_label,''), status,
		COALESCE(assignee,''), sla_due_at, opened_at, COALESCE(resolution_notes,''),
		CASE WHEN COALESCE(signature_data,'') <> '' THEN 1 ELSE 0 END,
		signature_captured_at, created_at, updated_at FROM jobs WHERE id = ?`, lib.Text(id))
	if err != nil || len(res.Rows) == 0 {
		return nil, err
	}
	row := res.Rows[0]
	detail := map[string]interface{}{
		"id":                  lib.ToString(row[0]),
		"jobNumber":           lib.ToString(row[1]),
		"customerId":          lib.ToString(row[2]),
		"customerName":        lib.ToString(row[3]),
		"address":             lib.ToString(row[4]),
		"latitude":            jsonFloat(row[5]),
		"longitude":           jsonFloat(row[6]),
		"equipmentSerial":     lib.ToString(row[7]),
		"equipmentLabel":      lib.ToString(row[8]),
		"status":              lib.ToString(row[9]),
		"assignee":            lib.ToString(row[10]),
		"slaDueAt":            jsonNullableInt(row[11]),
		"openedAt":            jsonNullableInt(row[12]),
		"resolutionNotes":     lib.ToString(row[13]),
		"hasSignature":        jsonInt(row[14]) == 1,
		"signatureCapturedAt": jsonNullableInt(row[15]),
		"createdAt":           jsonInt(row[16]),
		"updatedAt":           jsonInt(row[17]),
		"checklist":           []map[string]interface{}{},
		"parts":               []map[string]interface{}{},
		"photos":              []map[string]interface{}{},
		"vanDepot":            []map[string]interface{}{},
	}

	checks, err := db.Execute(`SELECT id, COALESCE(label,''), COALESCE(done,0),
		COALESCE(photo_id,''), COALESCE(position,0) FROM job_checklist
		WHERE job_id = ? ORDER BY COALESCE(position,0) ASC, id ASC`, lib.Text(id))
	if err != nil {
		return nil, err
	}
	for _, item := range checks.Rows {
		detail["checklist"] = append(detail["checklist"].([]map[string]interface{}), map[string]interface{}{
			"id": lib.ToString(item[0]), "label": lib.ToString(item[1]),
			"done": jsonInt(item[2]) == 1, "photoId": lib.ToString(item[3]),
			"position": jsonInt(item[4]),
		})
	}

	photos, err := db.Execute(`SELECT id, COALESCE(checklist_id,''), COALESCE(captured_at,0)
		FROM job_photos WHERE job_id = ? ORDER BY COALESCE(captured_at,0) ASC`, lib.Text(id))
	if err != nil {
		return nil, err
	}
	for _, item := range photos.Rows {
		detail["photos"] = append(detail["photos"].([]map[string]interface{}), map[string]interface{}{
			"id": lib.ToString(item[0]), "checklistId": lib.ToString(item[1]),
			"capturedAt": jsonInt(item[2]),
		})
	}

	parts, err := db.Execute(`SELECT id, COALESCE(sku,''), COALESCE(name,''),
		COALESCE(quantity,0), COALESCE(source,'van_depot'), COALESCE(consumed_at,0)
		FROM job_parts WHERE job_id = ? ORDER BY COALESCE(consumed_at,0) ASC`, lib.Text(id))
	if err != nil {
		return nil, err
	}
	for _, item := range parts.Rows {
		detail["parts"] = append(detail["parts"].([]map[string]interface{}), map[string]interface{}{
			"id": lib.ToString(item[0]), "sku": lib.ToString(item[1]),
			"name": lib.ToString(item[2]), "quantity": jsonInt(item[3]),
			"source": lib.ToString(item[4]), "consumedAt": jsonInt(item[5]),
		})
	}

	depot, err := db.Execute(`SELECT sku, COALESCE(name,''), COALESCE(display_sku,sku),
		COALESCE(stock,0) FROM catalog WHERE COALESCE(active,0) = 1 AND COALESCE(stock,0) > 0
		ORDER BY COALESCE(name,'') ASC LIMIT 50`)
	if err != nil {
		// A job is still readable if the catalog has not been synced yet.
		return detail, nil
	}
	for _, item := range depot.Rows {
		detail["vanDepot"] = append(detail["vanDepot"].([]map[string]interface{}), map[string]interface{}{
			"sku": lib.ToString(item[0]), "name": lib.ToString(item[1]),
			"displaySku": lib.ToString(item[2]), "quantity": jsonInt(item[3]),
		})
	}
	return detail, nil
}

func JobExists(db *lib.TursoClient, id string) (bool, error) {
	res, err := db.Execute("SELECT id FROM jobs WHERE id = ?", lib.Text(id))
	return err == nil && len(res.Rows) > 0, err
}

func TouchJob(db *lib.TursoClient, id string, now int64) error {
	_, err := db.Execute("UPDATE jobs SET updated_at = ? WHERE id = ?", lib.Int(now), lib.Text(id))
	return err
}

func IsValidJobStatus(status string) bool { return validJobStatuses[status] }

// ValidJobTransition allows the documented pipeline (and an explicit no-op).
// Replaying an accepted mutation is handled by the idempotency table, not by
// loosening this rule.
func ValidJobTransition(current, next string) bool {
	if current == next || !validJobStatuses[current] || !validJobStatuses[next] {
		return current == next && validJobStatuses[current]
	}
	order := map[string]int{"open": 0, "assigned": 1, "parts_waiting": 2, "resolved": 3, "closed": 4}
	return order[next] == order[current]+1
}

func CurrentJobUpdatedAt(db *lib.TursoClient, id string) (int64, bool) {
	res, err := db.Execute("SELECT COALESCE(updated_at,0) FROM jobs WHERE id = ?", lib.Text(id))
	if err != nil || len(res.Rows) == 0 {
		return 0, false
	}
	return jsonInt(res.Rows[0][0]), true
}

func jsonInt(v interface{}) int64 {
	switch x := lib.Unwrap(v).(type) {
	case float64:
		return int64(x)
	case bool:
		if x {
			return 1
		}
	}
	return lib.ToInt64(v)
}

func jsonNullableInt(v interface{}) interface{} {
	if v == nil || lib.Unwrap(v) == nil {
		return nil
	}
	return jsonInt(v)
}

func jsonFloat(v interface{}) interface{} {
	if v == nil || lib.Unwrap(v) == nil {
		return nil
	}
	n, err := strconv.ParseFloat(strings.TrimSpace(lib.ToString(v)), 64)
	if err != nil {
		return nil
	}
	return n
}

func nullableJobText(s string) lib.TursoArg {
	if strings.TrimSpace(s) == "" {
		return lib.Null()
	}
	return lib.Text(s)
}

func jobNow() int64 { return time.Now().Unix() }
