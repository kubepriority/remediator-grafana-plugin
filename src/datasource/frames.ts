import { createDataFrame, DataFrame, FieldType } from '@grafana/data';
import { Approval, AuditEntry, Bucket, OverviewItem } from '../api';

export function auditFrame(refId: string, items: AuditEntry[]): DataFrame {
  return createDataFrame({
    refId,
    name: 'audit',
    fields: [
      { name: 'time', type: FieldType.time, values: items.map((i) => Date.parse(i.at)) },
      { name: 'category', type: FieldType.string, values: items.map((i) => i.category) },
      { name: 'actor', type: FieldType.string, values: items.map((i) => i.actor) },
      { name: 'cluster', type: FieldType.string, values: items.map((i) => i.cluster) },
      { name: 'namespace', type: FieldType.string, values: items.map((i) => i.namespace) },
      { name: 'target', type: FieldType.string, values: items.map((i) => i.target) },
      { name: 'alert', type: FieldType.string, values: items.map((i) => i.alert) },
      { name: 'operation', type: FieldType.string, values: items.map((i) => i.operation) },
      { name: 'outcome', type: FieldType.string, values: items.map((i) => i.outcome) },
      { name: 'cost_usd', type: FieldType.number, values: items.map((i) => i.cost_usd) },
      { name: 'incident_id', type: FieldType.string, values: items.map((i) => i.incident_id) },
      { name: 'detail', type: FieldType.string, values: items.map((i) => i.detail) },
    ],
  });
}

// Campos time, title, text e tags viram annotation no Grafana.
export function annotationFrame(refId: string, items: AuditEntry[]): DataFrame {
  return createDataFrame({
    refId,
    name: 'annotations',
    fields: [
      { name: 'time', type: FieldType.time, values: items.map((i) => Date.parse(i.at)) },
      {
        name: 'title',
        type: FieldType.string,
        values: items.map(
          (i) => `${i.category === 'approval' ? 'Aprovacao' : 'Acao'}: ${i.operation || i.alert} (${i.outcome})`
        ),
      },
      {
        name: 'text',
        type: FieldType.string,
        values: items.map((i) => `${i.namespace}/${i.target} · ${i.actor}${i.detail ? ' · ' + i.detail : ''}`),
      },
      {
        name: 'tags',
        type: FieldType.other,
        values: items.map((i) => ['remediator', i.category, i.outcome, i.namespace].filter(Boolean)),
      },
    ],
  });
}

// Buckets cobrem a janela em 24 fatias iguais terminando em `at`. A janela pode
// ser maior que o periodo pedido: fatias fora dele nao entram nos totais.
export function activityFrame(
  refId: string,
  at: string,
  hours: number,
  buckets: Bucket[],
  from = 0,
  to = Infinity
): DataFrame {
  const end = Date.parse(at) || Date.now();
  const slice = (hours * 3600 * 1000) / 24;
  const start = end - hours * 3600 * 1000;
  const byIdx = new Map(buckets.map((b) => [b.bucket, b]));
  const idx = Array.from({ length: 24 }, (_, n) => n).filter(
    (n) => start + (n + 1) * slice > from && start + n * slice <= to
  );
  const col = (k: keyof Bucket) => idx.map((n) => Number(byIdx.get(n)?.[k] ?? 0));
  return createDataFrame({
    refId,
    name: 'activity',
    fields: [
      { name: 'time', type: FieldType.time, values: idx.map((n) => start + n * slice) },
      { name: 'total', type: FieldType.number, values: col('total') },
      { name: 'open', type: FieldType.number, values: col('open') },
      { name: 'verified', type: FieldType.number, values: col('verified') },
      { name: 'uncertain', type: FieldType.number, values: col('uncertain') },
      { name: 'diagnosis', type: FieldType.number, values: col('diagnosis') },
      { name: 'other', type: FieldType.number, values: col('other') },
      { name: 'cost_usd', type: FieldType.number, values: col('cost') },
    ],
  });
}

export function incidentsFrame(refId: string, items: OverviewItem[]): DataFrame {
  return createDataFrame({
    refId,
    name: 'incidents',
    fields: [
      { name: 'received', type: FieldType.time, values: items.map((i) => Date.parse(i.received_at)) },
      { name: 'id', type: FieldType.string, values: items.map((i) => i.id) },
      { name: 'alert', type: FieldType.string, values: items.map((i) => i.alert_name) },
      { name: 'cluster', type: FieldType.string, values: items.map((i) => i.cluster) },
      { name: 'namespace', type: FieldType.string, values: items.map((i) => i.ns) },
      { name: 'workload', type: FieldType.string, values: items.map((i) => i.workload || i.pod || '') },
      { name: 'outcome', type: FieldType.string, values: items.map((i) => i.outcome) },
      { name: 'action', type: FieldType.string, values: items.map((i) => i.action_op) },
      { name: 'open', type: FieldType.boolean, values: items.map((i) => !i.ended_at) },
      { name: 'cost_usd', type: FieldType.number, values: items.map((i) => i.cost) },
    ],
  });
}

export function approvalsFrame(refId: string, items: Approval[]): DataFrame {
  return createDataFrame({
    refId,
    name: 'approvals',
    fields: [
      { name: 'created', type: FieldType.time, values: items.map((i) => Date.parse(i.created_at)) },
      { name: 'id', type: FieldType.string, values: items.map((i) => i.id) },
      { name: 'status', type: FieldType.string, values: items.map((i) => i.status) },
      { name: 'alert', type: FieldType.string, values: items.map((i) => i.alert) },
      { name: 'namespace', type: FieldType.string, values: items.map((i) => i.namespace) },
      { name: 'workload', type: FieldType.string, values: items.map((i) => i.workload || i.pod || '') },
      { name: 'option', type: FieldType.string, values: items.map((i) => i.option_key) },
      { name: 'summary', type: FieldType.string, values: items.map((i) => i.summary) },
      { name: 'decided_by', type: FieldType.string, values: items.map((i) => i.decided_by ?? '') },
      { name: 'incident_id', type: FieldType.string, values: items.map((i) => i.incident_id) },
      // Numerico para o painel aplicar cor por limiar; contar texto ficava sempre verde.
      { name: 'pending', type: FieldType.number, values: items.map((i) => (i.status === 'pending' ? 1 : 0)) },
    ],
  });
}
