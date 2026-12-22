# Remediator

Bring [Remediator](https://github.com/kubepriority/remediator-grafana-plugin)
investigations, remediation actions, human approvals and audit trail into
Grafana.

Remediator is an AI-assisted incident remediation service for Kubernetes and
databases. It receives alerts, investigates them, proposes or executes
remediation actions and verifies the result. This app lets operators follow
and govern that work without leaving Grafana.

## Features

- **Overview**: incidents in the selected window, open, fixed and verified,
  actions without verification, AI cost and pending approvals.
- **Investigations**: filterable incident list with diagnosis, action,
  evidence and timeline.
- **Approvals**: human-in-the-loop queue. Editors and Admins can approve
  (execute) or reject an action; the Grafana login is recorded in the
  Remediator audit trail.
- **Remediator data source**: audit, activity (time series), recent incidents
  and approvals queries for any dashboard.
- **Annotations**: every action and approval on top of your metric panels.
- **Dashboard**: "Remediator - Operacao" included.

The user interface is in Portuguese (pt-BR).

## Requirements

- Grafana 13.2 or later.
- Remediator 4.9.2 or later, reachable from the Grafana server.
- A Remediator service account token (role `viewer` for read only or
  `operator` to decide approvals).

## Configuration

1. In the Remediator console open **Usuarios & Acessos** and create a user
   for Grafana, for example `grafana-plugin`, with role `viewer` or
   `operator`, restricted to the tenants Grafana should see. Copy the token.
2. In Grafana open **Administration > Plugins and data > Plugins >
   Remediator > Configuracao**, enter the console URL, the token and an
   optional default tenant, then **Salvar** and **Testar conexao**.
3. Saving also creates a **Remediator** data source when the organization has
   none, so the bundled dashboard works right away. If you upgraded from an
   earlier version, press **Salvar** once.

The token is stored encrypted in Grafana secure settings and is only used by
the plugin backend; it never reaches the browser. Only a fixed list of
read-only Remediator endpoints and the approval decisions are proxied.

## Provisioning

```yaml
apiVersion: 1
apps:
  - type: kubepriority-remediator-app
    org_id: 1
    jsonData:
      url: https://remediator.example.com
      tenant: acme
    secureJsonData:
      apiToken: ${REMEDIATOR_TOKEN}
```

## Limitations

- The data source runs in the browser, so it does not feed Grafana Alerting.
- Activity windows follow Remediator: 1h, 6h, 24h, 7d and 30d.

## Links

- [Source code and issues](https://github.com/kubepriority/remediator-grafana-plugin)
- [Changelog](https://github.com/kubepriority/remediator-grafana-plugin/blob/main/CHANGELOG.md)
