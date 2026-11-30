package handler

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	jobshandler "tajfroid-mobile/handlers/jobs"
	"tajfroid-mobile/lib"
)

type jobChecklistInput struct {
	ID       string `json:"id"`
	Label    string `json:"label"`
	Done     bool   `json:"done"`
	PhotoID  string `json:"photoId"`
	Position int    `json:"position"`
}

type jobUpdateBody struct {
	ID                  string              `json:"id"` // client-generated idempotency key
	Status              string              `json:"status"`
	Checklist           []jobChecklistInput `json:"checklist"`
	SignatureData       *string             `json:"signatureData"`
	SignatureCapturedAt *int64              `json:"signatureCapturedAt"`
	BaseUpdatedAt       int64               `json:"baseUpdatedAt"` // optimistic concurrency token
}

// Handler serves the job detail read and all phone-side PUT mutations. One
// client id identifies one accepted edit: a replay returns the current detail
// without moving the pipeline or rewriting the checklist again.
func Handler(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" {
		http.Error(w, "id required", http.StatusBadRequest)
		return
	}
	db := lib.NewTurso()

	switch r.Method {
	case http.MethodGet:
		detail, err := jobshandler.LoadDetail(db, id)
		if err != nil || detail == nil {
			http.Error(w, "job not found", http.StatusNotFound)
			return
		}
		lib.WriteJSON(w, http.StatusOK, detail)

	case http.MethodPut:
		var body jobUpdateBody
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			http.Error(w, "invalid body", http.StatusBadRequest)
			return
		}
		if body.ID == "" {
			http.Error(w, "id required", http.StatusBadRequest)
			return
		}

		// Idempotency first: a replayed PUT must not re-read a stale base token
		// and report a false conflict after its first successful application.
		if replay, err := db.Execute("SELECT id FROM job_mutations WHERE id = ?", lib.Text(body.ID)); err == nil && len(replay.Rows) > 0 {
			detail, err := jobshandler.LoadDetail(db, id)
			if err != nil || detail == nil {
				http.Error(w, "job not found", http.StatusNotFound)
				return
			}
			lib.WriteJSON(w, http.StatusOK, detail)
			return
		}

		current, err := db.Execute(`SELECT COALESCE(status,'open'),
			CASE WHEN COALESCE(signature_data,'') <> '' THEN 1 ELSE 0 END,
			COALESCE(updated_at,0) FROM jobs WHERE id = ?`, lib.Text(id))
		if err != nil || len(current.Rows) == 0 {
			http.Error(w, "job not found", http.StatusNotFound)
			return
		}
		row := current.Rows[0]
		currentStatus := lib.ToString(row[0])
		currentUpdatedAt := lib.ToInt64(row[2])

		if body.BaseUpdatedAt > 0 && body.BaseUpdatedAt != currentUpdatedAt {
			lib.WriteConflict(w, currentUpdatedAt)
			return
		}
		if body.Status != "" && !jobshandler.ValidJobTransition(currentStatus, body.Status) {
			http.Error(w, "invalid job status transition", http.StatusBadRequest)
			return
		}
		if body.Status == "resolved" {
			signed := lib.ToInt(row[1]) == 1 ||
				(body.SignatureData != nil && strings.TrimSpace(*body.SignatureData) != "")
			if !signed {
				http.Error(w, "customer signature is required before resolving", http.StatusBadRequest)
				return
			}
		}

		now := time.Now().Unix()
		stmts := []lib.TursoStmt{{
			SQL: `UPDATE jobs SET status = COALESCE(?, status),
				signature_data = COALESCE(?, signature_data),
				signature_captured_at = COALESCE(?, signature_captured_at),
				updated_at = ? WHERE id = ?`,
			Args: []lib.TursoArg{
				nullableJobStatus(body.Status), nullableSignature(body.SignatureData),
				nullableSignatureAt(body.SignatureCapturedAt), lib.Int(now), lib.Text(id),
			},
		}}

		if body.Checklist != nil {
			stmts = append(stmts, lib.TursoStmt{
				SQL:  "DELETE FROM job_checklist WHERE job_id = ?",
				Args: []lib.TursoArg{lib.Text(id)},
			})
			for _, item := range body.Checklist {
				label := strings.TrimSpace(item.Label)
				if label == "" {
					continue
				}
				if runes := []rune(label); len(runes) > 120 {
					label = string(runes[:120])
				}
				itemID := strings.TrimSpace(item.ID)
				if itemID == "" {
					itemID = lib.NewID()
				}
				photoID := lib.Null()
				if strings.TrimSpace(item.PhotoID) != "" {
					photoID = lib.Text(strings.TrimSpace(item.PhotoID))
				}
				done := 0
				if item.Done {
					done = 1
				}
				stmts = append(stmts, lib.TursoStmt{
					SQL: `INSERT INTO job_checklist
						(id, job_id, label, done, photo_id, position, created_at, updated_at)
						VALUES (?,?,?,?,?,?,?,?)`,
					Args: []lib.TursoArg{
						lib.Text(itemID), lib.Text(id), lib.Text(label), lib.Int(int64(done)),
						photoID, lib.Int(int64(item.Position)), lib.Int(now), lib.Int(now),
					},
				})
			}
		}

		stmts = append(stmts, lib.TursoStmt{
			SQL:  "INSERT INTO job_mutations (id, job_id, created_at) VALUES (?,?,?)",
			Args: []lib.TursoArg{lib.Text(body.ID), lib.Text(id), lib.Int(now)},
		})
		if _, err := db.ExecuteBatch(r.Context(), stmts...); err != nil {
			http.Error(w, "could not save job", http.StatusInternalServerError)
			return
		}

		detail, err := jobshandler.LoadDetail(db, id)
		if err != nil || detail == nil {
			http.Error(w, "job not found", http.StatusNotFound)
			return
		}
		lib.WriteJSON(w, http.StatusOK, detail)

	default:
		w.Header().Set("Allow", "GET, PUT")
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
	}
}

func nullableJobStatus(status string) lib.TursoArg {
	if !jobshandler.IsValidJobStatus(status) {
		return lib.Null()
	}
	return lib.Text(status)
}

func nullableSignature(value *string) lib.TursoArg {
	if value == nil {
		return lib.Null()
	}
	return lib.Text(*value)
}

func nullableSignatureAt(value *int64) lib.TursoArg {
	if value == nil {
		return lib.Null()
	}
	return lib.Int(*value)
}
