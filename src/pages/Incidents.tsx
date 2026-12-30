import React, { useMemo, useState } from 'react';
import { PluginPage, locationService } from '@grafana/runtime';
import {
  Button,
  Column,
  Combobox,
  Drawer,
  Field,
  Input,
  InteractiveTable,
  LoadingPlaceholder,
  Stack,
  Text,
} from '@grafana/ui';
import { get, Overview, OverviewItem } from '../api';
import { HoursPicker, LoadError, OutcomeBadge, when } from '../components/Common';
import { useLoad } from '../hooks/useLoad';
import { useLocation } from '../hooks/useLocation';
import { IncidentDetail } from '../components/IncidentDetail';
import { testIds } from '../components/testIds';

const RESULTS = [
  { label: 'Todos', value: 'all' },
  { label: 'Abertos', value: 'open' },
  { label: 'Encerrados', value: 'closed' },
  { label: 'Corrigidos e verificados', value: 'verified' },
  { label: 'Acao sem verificacao', value: 'uncertain' },
  { label: 'Somente diagnostico', value: 'diagnosis' },
  { label: 'Outros', value: 'other' },
];

const PAGE = 20;

export default function Incidents() {
  const [hours, setHours] = useState(24);
  const [result, setResult] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [offset, setOffset] = useState(0);
  // ?id= abre o detalhe: e o link usado pelas tabelas do dashboard.
  const selected = new URLSearchParams(useLocation().search).get('id');
  const ov = useLoad(() => get<Overview>('/overview', { hours, result, q, offset }), [hours, result, q, offset]);
  const total = ov.value?.data.matches ?? 0;
  const items = useMemo(() => ov.value?.data.items ?? [], [ov.value]);
  // InteractiveTable exige colunas estaveis entre renders.
  const columns = useMemo<Array<Column<OverviewItem>>>(
    () => [
      { id: 'received_at', header: 'Recebido', cell: ({ row }) => when(row.original.received_at) },
      { id: 'alert_name', header: 'Alerta' },
      { id: 'cluster', header: 'Cluster' },
      { id: 'ns', header: 'Namespace' },
      { id: 'workload', header: 'Workload', cell: ({ row }) => row.original.workload || row.original.pod || '-' },
      { id: 'outcome', header: 'Resultado', cell: ({ row }) => <OutcomeBadge outcome={row.original.outcome} /> },
      { id: 'action_op', header: 'Acao', cell: ({ row }) => row.original.action_op || '-' },
      {
        id: 'open',
        header: '',
        cell: ({ row }) => (
          <Button size="sm" variant="secondary" onClick={() => locationService.partial({ id: row.original.id })}>
            Detalhes
          </Button>
        ),
      },
    ],
    []
  );

  return (
    <PluginPage actions={<HoursPicker value={hours} onChange={(h) => (setHours(h), setOffset(0))} />}>
      <div data-testid={testIds.incidents.container}>
        <Stack gap={2} alignItems="flex-end" wrap="wrap">
          <Field label="Resultado">
            <Combobox
              width={30}
              options={RESULTS}
              value={result || 'all'}
              onChange={(v) => (setResult(v.value === 'all' ? '' : v.value), setOffset(0))}
            />
          </Field>
          <Field label="Busca (alerta, namespace, workload, pod ou id)">
            <Input
              width={40}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
              onKeyDown={(e) => e.key === 'Enter' && (setQ(search.trim()), setOffset(0))}
              suffix={
                <Button
                  size="sm"
                  fill="text"
                  icon="search"
                  aria-label="Buscar"
                  onClick={() => (setQ(search.trim()), setOffset(0))}
                />
              }
            />
          </Field>
          <Button variant="secondary" icon="sync" onClick={ov.reload}>
            Atualizar
          </Button>
        </Stack>
        <LoadError error={ov.error} />
        {ov.loading && !ov.value ? (
          <LoadingPlaceholder text="Carregando..." />
        ) : (
          <Stack direction="column" gap={2}>
            <Text color="secondary">{total} investigacoes encontradas</Text>
            <InteractiveTable getRowId={(r) => r.id} data={items} columns={columns} />
            <Stack gap={1}>
              <Button
                size="sm"
                variant="secondary"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE))}
              >
                Anterior
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={offset + PAGE >= total}
                onClick={() => setOffset(offset + PAGE)}
              >
                Proxima
              </Button>
            </Stack>
          </Stack>
        )}
        {selected && (
          <Drawer
            title={items.find((i) => i.id === selected)?.alert_name ?? 'Investigacao'}
            subtitle={selected}
            onClose={() => locationService.partial({ id: null })}
            size="md"
          >
            <IncidentDetail id={selected} />
          </Drawer>
        )}
      </div>
    </PluginPage>
  );
}
