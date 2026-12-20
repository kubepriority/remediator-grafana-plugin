# Contribuindo

## Requisitos

Node 22+, Docker e Go 1.27 (ou Go via container `golang:1.27`).

## Desenvolvimento

```bash
npm install
npm run dev                                      # frontend em watch
go run github.com/magefile/mage -v build:linux   # backend
docker compose up --build                        # Grafana 13.4 + mock do Remediator
```

Grafana em http://localhost:3000. Sem variaveis o compose sobe o mock em
`mock/mock.py` (dados ficticios, token `mock-token`, tenant `acme`). Para um
Remediator real exporte `REMEDIATOR_URL`, `REMEDIATOR_TOKEN` e opcionalmente
`REMEDIATOR_TENANT` antes do `docker compose up`. Nunca versionar token real.

## Testes

```bash
npm run typecheck && npm run lint && npm run test:ci
go test ./...
npm run e2e        # Playwright contra o Grafana do docker compose
```

## Instalacao manual (Grafana self-hosted)

Enquanto o plugin nao estiver no catalogo, extraia o zip da release em
`/var/lib/grafana/plugins` e libere o carregamento sem assinatura:

```ini
[plugins]
allow_loading_unsigned_plugins = hopefulscallop852-remediator-app,hopefulscallop852-remediator-datasource
```

## Release

Atualize `version` em `package.json` e `CHANGELOG.md`, crie a tag `vX.Y.Z` e
envie. O workflow `release.yml` publica o zip e o `.sha1` na release do
GitHub.

Assinatura: com assinatura privada, rode `npm run sign -- --rootUrls
https://grafana.exemplo.com/` com `GRAFANA_ACCESS_POLICY_TOKEN` (escopo
`plugins:write`) no ambiente. Plugins do catalogo publico sao assinados apos
a aprovacao da Grafana Labs; entao crie o secret
`GRAFANA_ACCESS_POLICY_TOKEN` no repositorio e habilite `policy_token` em
`.github/workflows/release.yml`.

## Guia para revisao (catalogo Grafana)

```bash
git clone https://github.com/kubepriority/remediator-grafana-plugin
cd remediator-grafana-plugin
npm ci && npm run build
docker run --rm -v "$PWD":/src -w /src golang:1.27 go run github.com/magefile/mage -v build:linux
docker compose up --build
```

Abra http://localhost:3000 (admin/admin). O app ja vem configurado contra o
mock e o data source `Remediator` ja vem provisionado.

1. **More apps > Remediator > Visao geral**: 8 incidentes, 1 aprovacao
   pendente.
2. **Investigacoes**: clique em um incidente para abrir o detalhe.
3. **Aprovacoes**: aprove ou rejeite `apr-1` com uma nota (papel Editor ou
   Admin; Viewer apenas visualiza).
4. **Dashboards > Remediator - Operacao**: paineis e annotations.
5. **Configuracao**: **Testar conexao** retorna o usuario `grafana-plugin`.
