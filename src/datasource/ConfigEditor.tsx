import React from 'react';
import { DataSourcePluginOptionsEditorProps } from '@grafana/data';
import { Alert } from '@grafana/ui';

export function ConfigEditor(_props: DataSourcePluginOptionsEditorProps) {
  return (
    <Alert severity="info" title="Sem configuracao propria">
      Este data source usa a URL e o token configurados no app Remediator (Administracao &gt; Plugins &gt; Remediator).
      Use &quot;Save &amp; test&quot; para validar a conexao.
    </Alert>
  );
}
