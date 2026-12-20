package plugin

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/grafana/grafana-plugin-sdk-go/backend"
)

type seen struct {
	method, path, query, auth, body string
}

func newTestApp(t *testing.T, tenant string) (*App, *[]seen) {
	t.Helper()
	var calls []seen
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		calls = append(calls, seen{r.Method, r.URL.Path, r.URL.RawQuery, r.Header.Get("Authorization"), string(b)})
		if r.URL.Path == "/prefix/console/me" {
			_, _ = w.Write([]byte(`{"name":"grafana","role":"viewer","allowed_tenants":["acme"]}`))
			return
		}
		_, _ = w.Write([]byte(`{"ok":true}`))
	}))
	t.Cleanup(up.Close)
	js, _ := json.Marshal(map[string]string{"url": up.URL + "/prefix/", "tenant": tenant})
	inst, err := NewApp(context.Background(), backend.AppInstanceSettings{
		JSONData:                js,
		DecryptedSecureJSONData: map[string]string{"apiToken": "tok-123"},
	})
	if err != nil {
		t.Fatal(err)
	}
	return inst.(*App), &calls
}

func call(t *testing.T, a *App, method, target, body, role string) *httptest.ResponseRecorder {
	t.Helper()
	mux := http.NewServeMux()
	a.registerRoutes(mux)
	req := httptest.NewRequest(method, target, strings.NewReader(body))
	if role != "" {
		pc := backend.PluginContext{User: &backend.User{Login: "maria", Role: role}}
		req = req.WithContext(backend.WithPluginContext(req.Context(), pc))
	}
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	return rec
}

func TestReadForwardsOnlyAllowedParams(t *testing.T) {
	a, calls := newTestApp(t, "acme")
	rec := call(t, a, "GET", "/api/audit?hours=48&format=csv&evil=1", "", "Viewer")
	if rec.Code != 200 {
		t.Fatalf("status %d %s", rec.Code, rec.Body)
	}
	c := (*calls)[0]
	if c.path != "/prefix/console/audit" || c.auth != "Bearer tok-123" {
		t.Fatalf("chamada inesperada %+v", c)
	}
	if c.query != "format=json&hours=48&tenant=acme" {
		t.Fatalf("query %q", c.query)
	}
}

func TestExplicitTenantWins(t *testing.T) {
	a, calls := newTestApp(t, "acme")
	call(t, a, "GET", "/api/overview?tenant=globex&hours=24", "", "Viewer")
	if q := (*calls)[0].query; q != "hours=24&tenant=globex" {
		t.Fatalf("query %q", q)
	}
}

func TestUnknownPathIsNotForwarded(t *testing.T) {
	a, calls := newTestApp(t, "")
	for _, p := range []string{"/api/users", "/api/config", "/console/users", "/api/incidents/..%2Fusers"} {
		if rec := call(t, a, "GET", p, "", "Admin"); rec.Code == 200 {
			t.Fatalf("%s respondeu 200", p)
		}
	}
	if len(*calls) != 0 {
		t.Fatalf("chamadas indevidas %+v", *calls)
	}
}

func TestDecisionNeedsEditor(t *testing.T) {
	a, calls := newTestApp(t, "")
	if rec := call(t, a, "POST", "/api/approvals/apr-1/approve", `{}`, "Viewer"); rec.Code != 403 {
		t.Fatalf("viewer: %d", rec.Code)
	}
	if rec := call(t, a, "POST", "/api/approvals/apr-1/delete", `{}`, "Admin"); rec.Code != 400 {
		t.Fatalf("decisao invalida: %d", rec.Code)
	}
	if len(*calls) != 0 {
		t.Fatal("chamada indevida")
	}
	rec := call(t, a, "POST", "/api/approvals/apr-1/reject", `{"note":"janela de manutencao"}`, "Editor")
	if rec.Code != 200 {
		t.Fatalf("editor: %d", rec.Code)
	}
	c := (*calls)[0]
	if c.method != "POST" || c.path != "/prefix/console/approvals/apr-1/reject" || c.body != `{"note":"[grafana:maria] janela de manutencao"}` {
		t.Fatalf("chamada %+v", c)
	}
}

func TestHealthReportsPrincipal(t *testing.T) {
	a, _ := newTestApp(t, "")
	res, _ := a.CheckHealth(context.Background(), &backend.CheckHealthRequest{})
	if res.Status != backend.HealthStatusOk || !strings.Contains(res.Message, "grafana") {
		t.Fatalf("%+v", res)
	}
}

func TestRejectsUnsafeURL(t *testing.T) {
	for _, u := range []string{"ftp://x", "https://user:pw@x", "https://x/?a=1", "x"} {
		js, _ := json.Marshal(map[string]string{"url": u})
		if _, err := NewApp(context.Background(), backend.AppInstanceSettings{JSONData: js}); err == nil {
			t.Fatalf("aceitou %s", u)
		}
	}
}
