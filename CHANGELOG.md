# Changelog

## 0.1.0 - 2026-12-20

- App plugin para Grafana 13.2+ (testado no 13.4) com backend Go.
- Paginas Visao geral, Investigacoes (com detalhe) e Aprovacoes (aprovar e
  rejeitar com nota, exige Editor/Admin no Grafana e operator no token).
- Data source `kubepriority-remediator-datasource` com consultas de auditoria,
  atividade, incidentes recentes e aprovacoes, e annotations de acoes.
- Dashboard "Remediator - Operacao".
- Token de conta de servico em `secureJsonData`, proxy com allowlist de rotas e
  parametros, sem seguir redirecionamentos.
- Preparado para o catalogo Grafana: README do catalogo em ingles, logo,
  screenshots, mock do Remediator no docker compose para revisao e release
  automatica ao mudar a versao do package.json na main.
