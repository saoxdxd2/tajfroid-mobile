package handler

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	jobshandler "tajfroid-mobile/handlers/jobs"
	"tajfroid-mobile/lib"
)

type jobPhotoBody struct {
	ID          string `json:"id"` // client idempotency key / photo id
	ClientID    string `json:"clientId"`
	JobID       string `json:"jobId"`
	ChecklistID string `json:"checklistId"`
	DataURL     string `json:"dataUrl"`
	ContentType string `json:"contentType"`
	CapturedAt  int64  `json:"capturedAt"`
}

// Handler accepts a single compressed job photo from the phone. The client id
// is the primary key, so the mutation queue can replay this POST safely.
func Handler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var body jobPhotoBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "invalid body", http.StatusBadRequest)
		return
	}
	db := lib.NewTurso()
	if body.ID != "" {
		if replay, err := db.Execute("SELECT id FROM job_photos WHERE id = ?", lib.Text(body.ID)); err == nil && len(replay.Rows) > 0 {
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
	prefix, ok := photoMime(body.DataURL)
	if !ok {
		http.Error(w, "only JPEG, PNG and WebP photos are supported", http.StatusBadRequest)
		return
	}
	contentType := strings.TrimSpace(body.ContentType)
	if !strings.HasPrefix(contentType, "image/") {
		contentType = prefix
	}
	capturedAt := body.CapturedAt
	if capturedAt <= 0 {
		capturedAt = time.Now().Unix()
	}
	now := time.Now().Unix()

	checklistID := lib.Null()
	if strings.TrimSpace(body.ChecklistID) != "" {
		checklistID = lib.Text(strings.TrimSpace(body.ChecklistID))
	}
	_, err = db.ExecuteBatch(r.Context(),
		lib.TursoStmt{
			SQL: `INSERT INTO job_photos
				(id, job_id, checklist_id, data_url, content_type, captured_at, created_at)
				VALUES (?,?,COALESCE(?,NULL),?,?,?,?)`,
			Args: []lib.TursoArg{
				lib.Text(body.ID), lib.Text(body.JobID), checklistID,
				lib.Text(body.DataURL), lib.Text(contentType), lib.Int(capturedAt), lib.Int(now),
			},
		},
		lib.TursoStmt{
			SQL:  "UPDATE jobs SET updated_at = ? WHERE id = ?",
			Args: []lib.TursoArg{lib.Int(now), lib.Text(body.JobID)},
		},
	)
	if err != nil {
		http.Error(w, "could not save photo", http.StatusInternalServerError)
		return
	}
	lib.WriteJSON(w, http.StatusCreated, map[string]interface{}{"id": body.ID})
}

func photoMime(dataURL string) (string, bool) {
	prefix := strings.ToLower(strings.TrimSpace(dataURL))
	for _, mime := range []string{"image/jpeg", "image/png", "image/webp"} {
		if strings.HasPrefix(prefix, "data:"+mime+";base64,") {
			return mime, true
		}
	}
	return "", false
}
