package plugin

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/grafana/grafana-plugin-sdk-go/backend"
	"github.com/grafana/grafana-plugin-sdk-go/backend/instancemgmt"
	"github.com/grafana/grafana-plugin-sdk-go/backend/resource/httpadapter"
)

var (
	_ backend.CallResourceHandler   = (*App)(nil)
	_ instancemgmt.InstanceDisposer = (*App)(nil)
	_ backend.CheckHealthHandler    = (*App)(nil)
)

// Settings vem do provisionamento ou da pagina de configuracao do app.
// O token fica somente em secureJsonData: o frontend nunca o le de volta.
type Settings struct {
	URL    string `json:"url"`
	Tenant string `json:"tenant"`
	token  string
}

// App encaminha chamadas do Grafana para a API /console do Remediator.
type App struct {
	backend.CallResourceHandler
	settings Settings
	base     *url.URL
	client   *http.Client
}

func loadSettings(s backend.AppInstanceSettings) (Settings, *url.URL, error) {
	var cfg Settings
	if len(s.JSONData) > 0 {
		if err := json.Unmarshal(s.JSONData, &cfg); err != nil {
			return cfg, nil, fmt.Errorf("jsonData invalido: %w", err)
		}
	}
	cfg.token = strings.TrimSpace(s.DecryptedSecureJSONData["apiToken"])
	cfg.Tenant = strings.ToLower(strings.TrimSpace(cfg.Tenant))
	if cfg.URL == "" {
		return cfg, nil, nil
	}
	u, err := url.Parse(strings.TrimRight(strings.TrimSpace(cfg.URL), "/"))
	if err != nil || (u.Scheme != "https" && u.Scheme != "http") || u.Host == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" {
		return cfg, nil, errors.New("URL do Remediator invalida: use http(s)://host[:porta][/prefixo] sem credenciais")
	}
	return cfg, u, nil
}

// NewApp cria a instancia a cada mudanca de configuracao do app.
func NewApp(_ context.Context, s backend.AppInstanceSettings) (instancemgmt.Instance, error) {
	cfg, base, err := loadSettings(s)
	if err != nil {
		return nil, err
	}
	a := &App{settings: cfg, base: base, client: &http.Client{
		Timeout: 30 * time.Second,
		// Redirecionamento poderia levar o token a outro host.
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}}
	mux := http.NewServeMux()
	a.registerRoutes(mux)
	a.CallResourceHandler = httpadapter.New(mux)
	return a, nil
}

func (a *App) Dispose() { a.client.CloseIdleConnections() }

// CheckHealth valida URL e token consultando /console/me.
func (a *App) CheckHealth(ctx context.Context, _ *backend.CheckHealthRequest) (*backend.CheckHealthResult, error) {
	fail := func(msg string) (*backend.CheckHealthResult, error) {
		return &backend.CheckHealthResult{Status: backend.HealthStatusError, Message: msg}, nil
	}
	if a.base == nil || a.settings.token == "" {
		return fail("Configure a URL do Remediator e o token da conta de servico")
	}
	status, body, err := a.forward(ctx, http.MethodGet, "/console/me", nil, nil)
	if err != nil {
		return fail("Remediator inacessivel: " + err.Error())
	}
	if status != http.StatusOK {
		return fail(fmt.Sprintf("Remediator respondeu HTTP %d (token invalido ou sem permissao)", status))
	}
	var me struct {
		Name           string   `json:"name"`
		Role           string   `json:"role"`
		AllowedTenants []string `json:"allowed_tenants"`
	}
	_ = json.Unmarshal(body, &me)
	msg := fmt.Sprintf("Conectado como %s (papel %s, tenants %s)", me.Name, me.Role, strings.Join(me.AllowedTenants, ","))
	if me.Role == "admin" {
		msg += ". Aviso: prefira conta de servico viewer ou operator"
	}
	return &backend.CheckHealthResult{Status: backend.HealthStatusOk, Message: msg}, nil
}
