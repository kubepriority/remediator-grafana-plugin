import React, { useMemo, useState } from 'react';
import { PluginPage } from '@grafana/runtime';
import { Column, useTheme2, InteractiveTable, LinkButton, LoadingPlaceholder, Stack, Text } from '@grafana/ui';
import { Approval, get, Overview as OverviewData, OverviewItem } from '../api';
import { HoursPicker, LoadError, OutcomeBadge, Stat, when } from '../components/Common';
import { useLoad } from '../hooks/useLoad';
import { prefixRoute } from '../utils/utils.routing';
import { ROUTES } from '../constants';
import { testIds } from '../components/testIds';

// InteractiveTable exige colunas estaveis entre renders.
const COLUMNS: Array<Column<OverviewItem>> = [
  { id: 'received_at', header: 'Recebido', cell: ({ row }) => when(row.original.received_at) },
  { id: 'alert_name', header: 'Alerta' },
  { id: 'ns', header: 'Namespace' },
  { id: 'workload', header: 'Workload', cell: ({ row }) => row.original.workload || row.original.pod || '-' },
  { id: 'outcome', header: 'Resultado', cell: ({ row }) => <OutcomeBadge outcome={row.original.outcome} /> },
  { id: 'action_op', header: 'Acao', cell: ({ row }) => row.original.action_op || '-' },
];

export default function Overview() {
  const theme = useTheme2();
  const [hours, setHours] = useState(24);
  const ov = useLoad(() => get<OverviewData>('/overview', { hours }), [hours]);
  const ap = useLoad(() => get<{ approvals: Approval[] }>('/approvals', { status: 'pending' }), []);

  const buckets = ov.value?.data.buckets ?? [];
  const sum = (k: 'total' | 'open' | 'verified' | 'uncertain' | 'cost') =>
    buckets.reduce((acc, b) => acc + (b[k] || 0), 0);
  const pending = ap.value?.approvals.length ?? 0;
  const recent = useMemo(() => (ov.value?.data.items ?? []).slice(0, 10), [ov.value]);

  return (
    <PluginPage actions={<HoursPicker value={hours} onChange={setHours} />}>
      <div data-testid={testIds.overview.container}>
        <LoadError error={ov.error || ap.error} />
        {ov.loading && !ov.value ? (
          <LoadingPlaceholder text="Carregando..." />
        ) : (
          <Stack direction="column" gap={3}>
            {ov.value && (
              <Text color="secondary">
                Cluster {ov.value.cluster} · tenant {ov.value.tenant || '-'} · ambiente {ov.value.env || '-'} · modo{' '}
                {ov.value.mode} · versao {ov.value.version}
              </Text>
            )}
            <Stack gap={2} wrap="wrap">
              <Stat label="Incidentes na janela" value={sum('total')} />
              <Stat label="Abertos" value={sum('open')} tone={theme.colors.warning.text} />
              <Stat label="Corrigidos e verificados" value={sum('verified')} tone={theme.colors.success.text} />
              <Stat label="Acoes sem verificacao" value={sum('uncertain')} tone={theme.colors.error.text} />
              <Stat label="Custo IA (USD)" value={sum('cost').toFixed(2)} />
              <Stat
                label="Aprovacoes pendentes"
                value={
                  <LinkButton fill="text" size="lg" href={prefixRoute(ROUTES.Approvals)}>
                    {pending}
                  </LinkButton>
                }
                tone={pending ? theme.colors.warning.text : undefined}
              />
            </Stack>
            <Text element="h3">Incidentes recentes</Text>
            <InteractiveTable getRowId={(r) => r.id} data={recent} columns={COLUMNS} />
            <LinkButton variant="secondary" href={prefixRoute(ROUTES.Incidents)} icon="list-ul">
              Ver todas as investigacoes
            </LinkButton>
          </Stack>
        )}
      </div>
    </PluginPage>
  );
}
