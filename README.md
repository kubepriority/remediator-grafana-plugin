# Remediator para Grafana

App plugin do Grafana (13.2 ou superior; desenvolvido e testado no 13.4) que
traz para dentro do Grafana as investigacoes, acoes de remediacao, aprovacoes
manuais e a auditoria do Remediator (Kubepriority).

- **Visao geral**: incidentes da janela, abertos, corrigidos e verificados,
  acoes sem verificacao, custo de IA e aprovacoes pendentes.
- **Investigacoes**: lista filtravel com detalhe do diagnostico, acao,
  evidencias e linha do tempo.
- **Aprovacoes**: fila Human-in-the-Loop com aprovar e executar ou rejeitar,
  com nota registrada na auditoria do Remediator.
- **Data source Remediator**: consultas de auditoria, atividade (serie
  temporal), incidentes recentes e aprovacoes para qualquer dashboard.
- **Annotations**: cada acao e aprovacao aparece sobre os graficos de metricas.
- **Dashboard** "Remediator - Operacao" incluido.

A administracao (usuarios, OIDC, ITSM, chat, tenants e agentes) continua
somente na console do Remediator.

## Arquitetura

```
Navegador (Grafana UI)
   │  /api/plugins/kubepriority-remediator-app/resources/api/...
   ▼
Backend Go do app (dentro do Grafana)
   │  allowlist de rotas e parametros + Authorization: Bearer <token>
   ▼
Remediator /console/* e /incidents/{id}
```

- O token fica em `secureJsonData` (criptografado pelo Grafana) e nunca vai ao
  navegador. O data source e somente frontend e consulta pelo backend do app.
- Somente rotas de leitura listadas em `pkg/plugin/proxy.go` e as decisoes de
  aprovacao sao encaminhadas. Nenhum caminho livre vindo do navegador.
- Decidir aprovacao exige papel **Editor** ou **Admin** no Grafana e papel
  **operator** do token no Remediator. O login Grafana vai na nota da decisao
  (`[grafana:login] ...`).
- O isolamento por tenant e feito pelo Remediator com base no token. Requer
  Remediator **4.9.2** ou superior (corrige o filtro de tenant nas aprovacoes).

## Token de API (conta de servico)

1. Na console do Remediator, abra **Usuarios & Acessos** e cadastre um usuario
   para o Grafana, por exemplo `grafana-plugin`.
2. Papel `viewer` para somente leitura ou `operator` para aprovar acoes.
   Restrinja aos tenants que o Grafana deve ver. Evite `admin`.
3. Copie o token exibido uma unica vez.
4. No Grafana: **Administration > Plugins and data > Plugins > Remediator >
   Configuracao**. Informe a URL da console, o token e opcionalmente o tenant
   padrao. Salve e use **Testar conexao**.

Revogar o usuario na console invalida o token imediatamente.

## Provisionamento

```yaml
# provisioning/plugins/remediator.yaml
apiVersion: 1
apps:
  - type: kubepriority-remediator-app
    org_id: 1
    jsonData:
      url: https://remediator.exemplo.com.br
      tenant: acme
    secureJsonData:
      apiToken: ${REMEDIATOR_TOKEN}
```

```yaml
# provisioning/datasources/remediator.yaml
apiVersion: 1
datasources:
  - name: Remediator
    type: kubepriority-remediator-datasource
    uid: remediator
```

## Instalacao

O plugin ainda nao e assinado pela Grafana Labs. Em Grafana self-hosted:

```ini
[plugins]
allow_loading_unsigned_plugins = kubepriority-remediator-app,kubepriority-remediator-datasource
```

Baixe o zip da release no GitHub e extraia em `/var/lib/grafana/plugins`, ou
use `GF_INSTALL_PLUGINS` / `GF_PLUGINS_PREINSTALL` apontando para o zip.
Grafana Cloud exige plugin assinado; veja a secao Assinatura.

## Desenvolvimento

Requisitos: Node 22+, Docker e Go 1.26 (ou Go via container).

```bash
npm install
npm run dev                      # frontend em watch
go run github.com/magefile/mage -v build:linux   # backend
REMEDIATOR_URL=https://remediator.exemplo.com.br REMEDIATOR_TOKEN=... docker compose up --build
```

Grafana em http://localhost:3000. Testes:

```bash
npm run typecheck && npm run lint && npm run test:ci
go test ./...
npm run e2e        # Playwright com o Grafana do docker compose
```

## Assinatura

Para Grafana Cloud ou para remover o aviso de plugin nao assinado, gere uma
assinatura privada ou community na grafana.com e rode `npm run sign` com
`GRAFANA_ACCESS_POLICY_TOKEN`. Para assinar nas releases, crie o secret
`GRAFANA_ACCESS_POLICY_TOKEN` no repositorio e descomente `policy_token` em
`.github/workflows/release.yml`. Sem isso a release sai sem assinatura.

## Limitacoes

- O data source e frontend: nao alimenta Grafana Alerting nem relatorios
  server-side.
- A consulta "Incidentes recentes" traz os 20 mais recentes da janela; para
  listas longas use "Auditoria" (ate 300 incidentes por consulta).
- Janelas da atividade seguem as do Remediator: 1h, 6h, 24h, 7d e 30d.

## Licenca

MIT
