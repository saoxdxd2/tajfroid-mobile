package handler

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"tajfroid-mobile/lib"
)

func pipelineReply(results [][][]interface{}) []byte {
	out := make([]map[string]interface{}, 0, len(results))
	for _, rows := range results {
		out = append(out, map[string]interface{}{
			"type": "execute",
			"response": map[string]interface{}{
				"result": map[string]interface{}{
					"cols": []string{}, "rows": rows, "affected_row_count": 0,
				},
			},
		})
	}
	raw, _ := json.Marshal(map[string]interface{}{"results": out})
	return raw
}

func TestJobUpdateReportsConflictOnStaleBase(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body lib.TursoPipelineBody
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
			return
		}
		results := make([][][]interface{}, 0, len(body.Requests))
		for _, req := range body.Requests {
			rows := [][]interface{}{}
			if strings.Contains(req.Stmt.SQL, "COALESCE(status") {
				rows = [][]interface{}{{lib.Text("assigned"), 0, 42}}
			}
			results = append(results, rows)
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write(pipelineReply(results))
	}))
	defer srv.Close()
	t.Setenv("TURSO_DATABASE_URL", srv.URL)
	t.Setenv("TURSO_AUTH_TOKEN", "test")

	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPut, "/api/jobs/manage?id=j1",
		strings.NewReader(`{"id":"m1","status":"resolved","baseUpdatedAt":7}`))
	Handler(rec, req)
	if rec.Code != http.StatusConflict {
		t.Fatalf("status=%d body=%s", rec.Code, rec.Body.String())
	}
	var detail map[string]interface{}
	if err := json.Unmarshal(rec.Body.Bytes(), &detail); err != nil {
		t.Fatal(err)
	}
	if detail["currentUpdatedAt"] != float64(42) {
		t.Fatalf("currentUpdatedAt=%#v", detail["currentUpdatedAt"])
	}
}

func TestJobUpdateReplayDoesNotRewriteJob(t *testing.T) {
	sqls := []string{}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body lib.TursoPipelineBody
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
			return
		}
		results := make([][][]interface{}, 0, len(body.Requests))
		for _, req := range body.Requests {
			sql := req.Stmt.SQL
			sqls = append(sqls, sql)
			rows := [][]interface{}{}
			switch {
			case strings.Contains(sql, "FROM job_mutations"):
				rows = [][]interface{}{{"m1"}}
			case strings.Contains(sql, "FROM jobs WHERE id"):
				rows = [][]interface{}{{
					"j1", "SAV-26-1", "c1", "Client", "Address", nil, nil,
					"SN-1", "Fridge", "assigned", "tech", nil, nil, "", 0, nil, 1, 42,
				}}
			}
			results = append(results, rows)
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write(pipelineReply(results))
	}))
	defer srv.Close()
	t.Setenv("TURSO_DATABASE_URL", srv.URL)
	t.Setenv("TURSO_AUTH_TOKEN", "test")

	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPut, "/api/jobs/manage?id=j1",
		strings.NewReader(`{"id":"m1","status":"parts_waiting","baseUpdatedAt":7}`))
	Handler(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("status=%d body=%s", rec.Code, rec.Body.String())
	}
	for _, sql := range sqls {
		upper := strings.ToUpper(sql)
		if strings.Contains(upper, "UPDATE JOBS") ||
			strings.Contains(upper, "DELETE FROM JOB_CHECKLIST") ||
			strings.Contains(upper, "INSERT INTO JOB_CHECKLIST") ||
			strings.Contains(upper, "INSERT INTO JOB_MUTATIONS") {
			t.Fatalf("replay must not rewrite the job: %s", sql)
		}
	}
}
