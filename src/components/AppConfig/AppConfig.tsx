import React, { ChangeEvent, SyntheticEvent, useState } from 'react';
import { lastValueFrom } from 'rxjs';
import { AppPluginMeta, PluginConfigPageProps, PluginMeta } from '@grafana/data';
import { getBackendSrv } from '@grafana/runtime';
import { Alert, Button, Field, FieldSet, Input, SecretInput, Stack, Text } from '@grafana/ui';
import { errorMessage } from '../../api';
import datasourceJson from '../../datasource/plugin.json';
import { testIds } from '../testIds';

export type AppPluginSettings = {
  url?: string;
  tenant?: string;
};

export interface AppConfigProps extends PluginConfigPageProps<AppPluginMeta<AppPluginSettings>> {}

const AppConfig = ({ plugin }: AppConfigProps) => {
  const { enabled, pinned, jsonData, secureJsonFields } = plugin.meta;
  const [url, setUrl] = useState(jsonData?.url ?? '');
  const [tenant, setTenant] = useState(jsonData?.tenant ?? '');
  const [token, setToken] = useState('');
  const [tokenSet, setTokenSet] = useState(Boolean(secureJsonFields?.apiToken));
  const [health, setHealth] = useState<{ ok: boolean; message: string }>();
  const [dsError, setDsError] = useState<string>();

  const disabled = !url || (!tokenSet && !token);

  const onSubmit = async (e: SyntheticEvent) => {
    e.preventDefault();
    if (disabled) {
      return;
    }
    await updatePlugin(plugin.meta.id, {
      enabled: true,
      pinned,
      jsonData: { url: url.trim(), tenant: tenant.trim() },
      // Token nao volta ao navegador; so reenviado quando alterado.
      secureJsonData: tokenSet ? undefined : { apiToken: token.trim() },
    });
    try {
      await ensureDatasource();
    } catch (err) {
      // A configuracao ja foi salva; sem recarregar para o aviso continuar na tela.
      setToken('');
      setTokenSet(true);
      setDsError(errorMessage(err));
      return;
    }
    window.location.reload();
  };

  const onTest = async () => {
    try {
      const res = await lastValueFrom(
        getBackendSrv().fetch<{ message: string }>({
          url: `/api/plugins/${plugin.meta.id}/health`,
          showErrorAlert: false,
        })
      );
      setHealth({ ok: true, message: res.data.message });
    } catch (err) {
      const e = err as { data?: { message?: string } };
      setHealth({ ok: false, message: e.data?.message ?? 'falha no teste' });
    }
  };

  return (
    <form onSubmit={onSubmit}>
      <FieldSet label="Conexao com o Remediator">
        <Text color="secondary" element="p">
          Crie uma conta de servico na console do Remediator em Usuarios &amp; Acessos (papel viewer para leitura ou
          operator para aprovar acoes, restrita aos tenants desejados) e cole o token abaixo. O token fica criptografado
          no Grafana e nunca e enviado ao navegador.
        </Text>
        <Field label="URL da console" description="Ex.: https://remediator.exemplo.com.br (sem /console)">
          <Input
            width={60}
            id="config-url"
            data-testid={testIds.appConfig.url}
            value={url}
            placeholder="https://remediator.exemplo.com.br"
            onChange={(e: ChangeEvent<HTMLInputElement>) => setUrl(e.target.value.trim())}
          />
        </Field>
        <Field label="Token da conta de servico">
          <SecretInput
            width={60}
            id="config-api-token"
            data-testid={testIds.appConfig.apiToken}
            value={token}
            isConfigured={tokenSet}
            placeholder="Token gerado em Usuarios & Acessos"
            onChange={(e: ChangeEvent<HTMLInputElement>) => setToken(e.target.value.trim())}
            onReset={() => (setToken(''), setTokenSet(false))}
          />
        </Field>
        <Field label="Tenant padrao (opcional)" description="Aplicado quando a consulta nao informa tenant">
          <Input
            width={30}
            id="config-tenant"
            data-testid={testIds.appConfig.tenant}
            value={tenant}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setTenant(e.target.value.trim())}
          />
        </Field>
        <Stack gap={2}>
          <Button type="submit" data-testid={testIds.appConfig.submit} disabled={disabled}>
            {enabled ? 'Salvar' : 'Salvar e habilitar'}
          </Button>
          <Button type="button" variant="secondary" onClick={onTest} disabled={!enabled}>
            Testar conexao
          </Button>
        </Stack>
        {dsError && (
          <Alert
            severity="warning"
            title="Configuracao salva, mas o data source Remediator nao foi criado"
            style={{ marginTop: 16 }}
          >
            {dsError}. Crie em Connections &gt; Data sources para usar o dashboard.
          </Alert>
        )}
        {health && (
          <Alert
            severity={health.ok ? 'success' : 'error'}
            title={health.ok ? 'Conexao ok' : 'Falha na conexao'}
            style={{ marginTop: 16 }}
          >
            {health.message}
          </Alert>
        )}
      </FieldSet>
    </form>
  );
};

export default AppConfig;

const updatePlugin = async (pluginId: string, data: Partial<PluginMeta>) =>
  lastValueFrom(getBackendSrv().fetch({ url: `/api/plugins/${pluginId}/settings`, method: 'POST', data }));

// O dashboard do app precisa de um data source; cria um se a organizacao ainda nao tiver.
async function ensureDatasource() {
  const list = await lastValueFrom(
    getBackendSrv().fetch<Array<{ type: string }>>({ url: '/api/datasources', showErrorAlert: false })
  );
  if (list.data.some((d) => d.type === datasourceJson.id)) {
    return;
  }
  await lastValueFrom(
    getBackendSrv().fetch({
      url: '/api/datasources',
      method: 'POST',
      data: { name: datasourceJson.name, type: datasourceJson.id, uid: 'remediator', access: 'proxy' },
      showErrorAlert: false,
      showSuccessAlert: false,
    })
  );
}
