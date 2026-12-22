import { lastValueFrom } from 'rxjs';
import { getBackendSrv } from '@grafana/runtime';

// Todas as chamadas passam pelo backend do app, que guarda o token do Remediator.
const BASE = '/api/plugins/kubepriority-remediator-app/resources/api';

export type Params = Record<string, string | number | undefined>;

export interface OverviewItem {
  id: string;
  ns: string;
  alert_name: string;
  workload: string;
  pod?: string;
  received_at: string;
  ended_at?: string | null;
  state: string;
  tenant: string;
  env: string;
  cluster: string;
  action_op: string;
  action_result: string;
  action_rollback: string;
  action_verified: boolean | null;
  outcome: string;
  cost: number;
  duration?: number | null;
}

export interface Bucket {
  bucket: number;
  total: number;
  open: number;
  verified: number;
  diagnosis: number;
  uncertain: number;
  other: number;
  cost: number;
}

export interface Overview {
  cluster: string;
  tenant: string;
  env: string;
  version: string;
  mode: string;
  data: { at: string; buckets: Bucket[]; matches: number; items: OverviewItem[] };
}

export interface AuditEntry {
  at: string;
  category: string;
  actor: string;
  cluster: string;
  namespace: string;
  target: string;
  alert: string;
  operation: string;
  outcome: string;
  detail: string;
  incident_id: string;
  cost_usd: number;
}

export interface Approval {
  id: string;
  incident_id: string;
  cluster: string;
  namespace: string;
  workload: string;
  pod?: string;
  alert: string;
  option_key: string;
  summary: string;
  diagnosis?: string;
  status: string;
  decided_by?: string;
  decision_note?: string;
  decided_at?: string;
  created_at: string;
}

export interface Me {
  id: string;
  name: string;
  role: string;
  allowed_tenants: string[];
}

function clean(params: Params = {}): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      out[k] = String(v);
    }
  }
  return out;
}

export async function get<T>(path: string, params?: Params): Promise<T> {
  const res = await lastValueFrom(
    getBackendSrv().fetch<T>({ url: `${BASE}${path}`, params: clean(params), showErrorAlert: false })
  );
  return res.data;
}

export async function decide(id: string, decision: 'approve' | 'reject', note: string): Promise<Approval> {
  const res = await lastValueFrom(
    getBackendSrv().fetch<Approval>({
      url: `${BASE}/approvals/${encodeURIComponent(id)}/${decision}`,
      method: 'POST',
      data: { note },
      showErrorAlert: false,
    })
  );
  return res.data;
}

export function errorMessage(e: unknown): string {
  const err = e as { data?: { message?: string }; message?: string; status?: number };
  return err?.data?.message || err?.message || `Falha HTTP ${err?.status ?? ''}`.trim();
}

// O Remediator aceita somente estas janelas na visao geral.
// Folga de 1 min: "now-24h" ja passou de 24h quando a consulta roda e pedia 7 dias.
const WINDOWS = [1, 6, 24, 168, 720];
export function overviewHours(from: number, now = Date.now()): number {
  return WINDOWS.find((h) => h * 3600000 + 60000 >= now - from) ?? 720;
}

export const OUTCOME_LABEL: Record<string, string> = {
  verified: 'Corrigido e verificado',
  uncertain: 'Acao sem verificacao',
  diagnosis: 'Somente diagnostico',
  other: 'Outros (suprimido, cancelado, na fila)',
};
