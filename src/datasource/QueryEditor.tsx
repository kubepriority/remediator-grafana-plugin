import React from 'react';
import { QueryEditorProps } from '@grafana/data';
import { Combobox, InlineField, InlineFieldRow, Input, MultiCombobox } from '@grafana/ui';
import { DataSource } from './datasource';
import { QueryType, RemediatorQuery } from './types';

type Props = QueryEditorProps<DataSource, RemediatorQuery>;

const TYPES: Array<{ label: string; value: QueryType; description: string }> = [
  { label: 'Auditoria', value: 'audit', description: 'Incidentes, acoes, aprovacoes e revisoes no periodo' },
  { label: 'Atividade', value: 'activity', description: 'Serie temporal de incidentes por resultado' },
  { label: 'Incidentes recentes', value: 'incidents', description: 'Ultimos 20 incidentes da janela' },
  { label: 'Aprovacoes', value: 'approvals', description: 'Fila e historico de aprovacoes manuais' },
];
const CATEGORIES = ['incident', 'action', 'approval', 'review'].map((c) => ({ label: c, value: c }));
const STATUS = ['all', 'pending', 'executed', 'failed', 'rejected'].map((s) => ({
  label: s === 'all' ? 'todos' : s,
  value: s,
}));

export function QueryEditor({ query, onChange, onRunQuery }: Props) {
  const type = query.queryType ?? 'audit';
  const set = (patch: Partial<RemediatorQuery>) => {
    onChange({ ...query, ...patch });
    onRunQuery();
  };
  const text = (key: 'tenant' | 'env' | 'cluster') => (
    <InlineField label={key} labelWidth={10}>
      <Input
        width={16}
        value={query[key] ?? ''}
        placeholder="$variavel"
        onChange={(e) => onChange({ ...query, [key]: e.currentTarget.value })}
        onBlur={onRunQuery}
      />
    </InlineField>
  );
  return (
    <>
      <InlineFieldRow>
        <InlineField label="Consulta" labelWidth={12}>
          <Combobox width={28} options={TYPES} value={type} onChange={(v) => set({ queryType: v.value })} />
        </InlineField>
        {type === 'audit' && (
          <InlineField label="Categorias" labelWidth={12}>
            <MultiCombobox
              width={40}
              options={CATEGORIES}
              value={query.categories ?? []}
              onChange={(v) => set({ categories: v.map((x) => x.value) })}
            />
          </InlineField>
        )}
        {type === 'approvals' && (
          <InlineField label="Estado" labelWidth={10}>
            <Combobox
              width={16}
              options={STATUS}
              value={query.status || 'all'}
              onChange={(v) => set({ status: v.value === 'all' ? '' : v.value })}
            />
          </InlineField>
        )}
      </InlineFieldRow>
      <InlineFieldRow>
        {text('tenant')}
        {type !== 'approvals' && text('env')}
        {type !== 'approvals' && text('cluster')}
      </InlineFieldRow>
    </>
  );
}
