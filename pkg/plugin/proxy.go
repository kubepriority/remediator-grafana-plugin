package plugin

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"

	"github.com/grafana/grafana-plugin-sdk-go/backend"
)

const maxBody = 8 << 20

var idPattern = regexp.MustCompile(`^[A-Za-z0-9_.:-]{1,128}$`)

// route descreve uma rota de leitura liberada: somente estes caminhos e
// parametros chegam ao Remediator. Nada vindo do navegador vira caminho livre.
type route struct {
	upstream string
	params   []string
}

var filters = []string{"tenant", "env", "cluster"}

var readRoutes = map[string]route{
	"/api/me":          {"/console/me", nil},
	"/api/overview":    {"/console/overview", append([]string{"hours", "q", "result", "offset"}, filters...)},
	"/api/audit":       {"/console/audit", append([]string{"hours"}, filters...)},
	"/api/approvals":   {"/console/approvals", append([]string{"status", "incident_id"}, filters...)},
	"/api/predictions": {"/console/predictions", filters},
	"/api/attention":   {"/console/attention", filters},
}

func (a *App) registerRoutes(mux *http.ServeMux) {
	for path, rt := range readRoutes {
		mux.HandleFunc("GET "+path, a.read(rt))
	}
	mux.HandleFunc("GET /api/incidents/{id}", a.incident)
	mux.HandleFunc("POST /api/approvals/{id}/{decision}", a.decide)
}

func (a *App) read(rt route) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		q := url.Values{}
		for _, p := range rt.params {
			if v := strings.TrimSpace(r.URL.Query().Get(p)); v != "" {
				q.Set(p, v)
			}
		}
		if q.Get("tenant") == "" && a.settings.Tenant != "" && slices.Contains(rt.params, "tenant") {
			q.Set("tenant", a.settings.Tenant)
		}
		if rt.upstream == "/console/audit" {
			q.Set("format", "json")
		}
		a.relay(w, r.Context(), http.MethodGet, rt.upstream, q, nil)
	}
}

func (a *App) incident(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !idPattern.MatchString(id) {
		http.Error(w, "identificador invalido", http.StatusBadRequest)
		return
	}
	a.relay(w, r.Context(), http.MethodGet, "/incidents/"+url.PathEscape(id), nil, nil)
}

// decide aprova ou rejeita. Exige papel Editor ou Admin no Grafana, alem do
// papel operator do token no Remediator, e registra o usuario Grafana na nota.
func (a *App) decide(w http.ResponseWriter, r *http.Request) {
	id, decision := r.PathValue("id"), r.PathValue("decision")
	if !idPattern.MatchString(id) || (decision != "approve" && decision != "reject") {
		http.Error(w, "requisicao invalida", http.StatusBadRequest)
		return
	}
	user := backend.PluginConfigFromContext(r.Context()).User
	if user == nil || (user.Role != "Editor" && user.Role != "Admin") {
		http.Error(w, "papel Editor ou Admin no Grafana necessario para decidir aprovacoes", http.StatusForbidden)
		return
	}
	var in struct {
		Note string `json:"note"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 8<<10)).Decode(&in); err != nil && !errors.Is(err, io.EOF) {
		http.Error(w, "corpo invalido", http.StatusBadRequest)
		return
	}
	who := user.Login
	if who == "" {
		who = user.Email
	}
	note := strings.TrimSpace("[grafana:" + who + "] " + strings.TrimSpace(in.Note))
	body, _ := json.Marshal(map[string]string{"note": note})
	a.relay(w, r.Context(), http.MethodPost, "/console/approvals/"+url.PathEscape(id)+"/"+decision, nil, body)
}

func (a *App) relay(w http.ResponseWriter, ctx context.Context, method, path string, q url.Values, body []byte) {
	if a.base == nil || a.settings.token == "" {
		http.Error(w, "plugin sem URL ou token do Remediator configurado", http.StatusPreconditionFailed)
		return
	}
	status, out, err := a.forward(ctx, method, path, q, body)
	if err != nil {
		backend.Logger.Warn("falha ao chamar Remediator", "path", path, "error", err)
		http.Error(w, "Remediator inacessivel", http.StatusBadGateway)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	if status >= 400 {
		// Mensagem de erro do Remediator vira JSON para o frontend exibir.
		w.WriteHeader(status)
		_ = json.NewEncoder(w).Encode(map[string]string{"message": strings.TrimSpace(string(out))})
		return
	}
	w.WriteHeader(status)
	_, _ = w.Write(out)
}

func (a *App) forward(ctx context.Context, method, path string, q url.Values, body []byte) (int, []byte, error) {
	u := *a.base
	u.Path = strings.TrimRight(u.Path, "/") + path
	u.RawQuery = q.Encode()
	var rd io.Reader
	if body != nil {
		rd = bytes.NewReader(body)
	}
	req, err := http.NewRequestWithContext(ctx, method, u.String(), rd)
	if err != nil {
		return 0, nil, err
	}
	req.Header.Set("Authorization", "Bearer "+a.settings.token)
	req.Header.Set("Accept", "application/json")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := a.client.Do(req)
	if err != nil {
		return 0, nil, err
	}
	defer func() { _ = resp.Body.Close() }()
	out, err := io.ReadAll(io.LimitReader(resp.Body, maxBody+1))
	if err != nil {
		return 0, nil, err
	}
	if len(out) > maxBody {
		return 0, nil, errors.New("resposta do Remediator excede 8 MiB")
	}
	return resp.StatusCode, out, nil
}
