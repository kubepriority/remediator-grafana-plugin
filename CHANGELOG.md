# Changelog

## 0.1.6 - 2026-12-30

- Navegacao entre paginas pelo proprio Grafana, sem `react-router-dom`. O plugin
  deixa de depender da versao de react-router que o Grafana fornece.
- `react-router` 7.18.3 ou maior nas dependencias de teste (GHSA-7m2v-44vx-v55w e
  GHSA-x8j4-g9rr-8j87, gravidade alta). O pacote do plugin nao inclui a biblioteca.

## 0.1.5 - 2026-12-22

- Periodo do dashboard corrigido: "ultimas 24 h" consultava 7 dias, 6 h
  consultava 24 h e 7 dias consultava 30. Grafico e custo somavam a mais.
- Incidentes suprimidos, cancelados e na fila aparecem no grafico ("Outros").
- "A aprovar" (antes "Pendentes") muda de cor quando ha pendencia; antes ficava verde.
- Tabelas em portugues, com resultado colorido e operacao visivel sem rolar.
  O alerta abre a investigacao (`incidents?id=`).
- A auditoria completa exige Remediator 4.12.2.

## 0.1.4 - 2026-12-22

- parse5 8.1.1 nas dependencias de teste (CVE-2026-133245). O validador do
  catalogo recusou a 0.1.3 por isso e ela ficou sem release. O pacote do
  plugin nao inclui parse5.

## 0.1.3 - 2026-12-22

- Salvar a configuracao cria o data source Remediator quando a organizacao
  ainda nao tem um. Sem ele o dashboard "Remediator - Operacao" abria vazio.

## 0.1.2 - 2026-12-20

- go.mod volta a exigir Go 1.27.3 (`toolchain go1.27.5` recomendado): o
  validador do catalogo roda Go 1.27.4 e recusava `go 1.27.5`. A release
  continua compilada com Go 1.27.5.

## 0.1.1 - 2026-12-20

- ID volta a `kubepriority-remediator-app` (e `kubepriority-remediator-datasource`)
  apos a org Grafana Cloud ser renomeada para `kubepriority`. A release 0.1.0
  usava o prefixo provisorio `hopefulscallop852`.
- Go 1.27.5 (govulncheck: GO-2026-7037/7038/7039/7049/7051/7052 na stdlib).

## 0.1.0 - 2026-12-20

- App plugin para Grafana 13.2+ (testado no 13.4) com backend Go.
- Paginas Visao geral, Investigacoes (com detalhe) e Aprovacoes (aprovar e
  rejeitar com nota, exige Editor/Admin no Grafana e operator no token).
- Data source `kubepriority-remediator-datasource` com consultas de auditoria,
  atividade, incidentes recentes e aprovacoes, e annotations de acoes.
- Dashboard "Remediator - Operacao".
- Token de conta de servico em `secureJsonData`, proxy com allowlist de rotas e
  parametros, sem seguir redirecionamentos.
- Grafana plugin SDK Go v0.303.3 (Go 1.27); o validador recusa SDK com mais
  de 5 meses.
- Preparado para o catalogo Grafana: README do catalogo em ingles, logo,
  screenshots, mock do Remediator no docker compose para revisao e release
  automatica ao mudar a versao do package.json na main.
