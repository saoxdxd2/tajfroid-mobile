package handler

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"tajfroid-mobile/lib"
)

func TestListHandlerSurvivesNullJobFields(t *testing.T) {
	var capturedSQL string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body lib.TursoPipelineBody
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
			return
		}
		if len(body.Requests) > 0 {
			capturedSQL = body.Requests[0].Stmt.SQL
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"results":[{"type":"execute","response":{"result":{"cols":[],"rows":[
			["j1","SAV-26-1",null,null,null,null,"","open","",null,null,0,1,2]
		],"affected_row_count":0}}}]}`))
	}))
	defer srv.Close()
	t.Setenv("TURSO_DATABASE_URL", srv.URL)
	t.Setenv("TURSO_AUTH_TOKEN", "test")

	rec := httptest.NewRecorder()
	Handler(rec, httptest.NewRequest(http.MethodGet, "/api/jobs", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("status=%d body=%s", rec.Code, rec.Body.String())
	}
	if !strings.Contains(capturedSQL, "COALESCE(customer_name") || !strings.Contains(capturedSQL, "COALESCE(address") {
		t.Fatalf("nullable fields must be coalesced: %s", capturedSQL)
	}
	var data struct {
		Jobs []map[string]interface{} `json:"jobs"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &data); err != nil {
		t.Fatal(err)
	}
	if len(data.Jobs) != 1 {
		t.Fatalf("jobs=%d", len(data.Jobs))
	}
	if data.Jobs[0]["address"] != "" || data.Jobs[0]["customerName"] != "" {
		t.Fatalf("null strings must become empty strings: %#v", data.Jobs[0])
	}
	if data.Jobs[0]["latitude"] != nil {
		t.Fatalf("null GPS must stay JSON null: %#v", data.Jobs[0]["latitude"])
	}
}

func TestValidJobTransitionFollowsPipeline(t *testing.T) {
	cases := []struct {
		from, to string
		want     bool
	}{
		{"open", "assigned", true},
		{"assigned", "parts_waiting", true},
		{"parts_waiting", "resolved", true},
		{"resolved", "closed", true},
		{"open", "resolved", false},
		{"closed", "open", false},
		{"assigned", "assigned", true},
	}
	for _, tc := range cases {
		if got := ValidJobTransition(tc.from, tc.to); got != tc.want {
			t.Errorf("%s -> %s = %v, want %v", tc.from, tc.to, got, tc.want)
		}
	}
}
