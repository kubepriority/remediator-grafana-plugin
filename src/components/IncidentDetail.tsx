import React from 'react';
import { Badge, LoadingPlaceholder, Stack, Text } from '@grafana/ui';
import { get } from '../api';
import { useLoad } from '../hooks/useLoad';
import { LoadError, when } from './Common';

interface Detail {
  state: string;
  reason?: string;
  incident: {
    cluster?: string;
    tenant?: string;
    env?: string;
    namespace?: string;
    workload?: string;
    pod?: string;
    started?: string;
    ended?: string;
  };
  report?: {
    mode?: string;
    model?: string;
    finding?: { hypothesis?: string };
    action?: { operation?: string; result?: string; rollback?: string; verified?: boolean };
    facts?: Array<{ id: string; signal: string; detail: string }>;
  };
  summary?: { diagnosis?: string; changes?: string[]; status?: string; next?: string };
  timeline?: Array<{ at: string; kind: string; data?: { operation?: string; summary?: string } }>;
}

export function IncidentDetail({ id }: { id: string }) {
  const d = useLoad(() => get<Detail>(`/incidents/${encodeURIComponent(id)}`), [id]);
  if (d.loading) {
    return <LoadingPlaceholder text="Carregando..." />;
  }
  if (d.error || !d.value) {
    return <LoadError error={d.error} />;
  }
  const { incident: i, report: r = {}, summary } = d.value;
  const act = r.action;
  const rows: Array<[string, React.ReactNode]> = [
    ['Estado', d.value.state],
    ['Cluster', i.cluster],
    ['Tenant', i.tenant],
    ['Ambiente', i.env],
    ['Namespace', i.namespace],
    ['Workload', i.workload || i.pod],
    ['Inicio', when(i.started)],
    ['Encerramento', when(i.ended)],
    ['Modo', r.mode],
    ['Modelo', r.model],
  ];
  return (
    <Stack direction="column" gap={2}>
      <Text element="h4">Diagnostico</Text>
      <Text>{summary?.diagnosis || r.finding?.hypothesis || d.value.reason || '-'}</Text>
      {summary?.changes?.map((c) => (
        <Text key={c} color="secondary">
          • {c}
        </Text>
      ))}
      {act && (
        <Stack gap={1} alignItems="center">
          <Text element="h4">Acao</Text>
          <Badge
            color={act.verified ? 'green' : act.rollback || act.result !== 'success' ? 'red' : 'orange'}
            text={`${act.operation} · ${act.verified ? 'verificada' : act.rollback ? 'revertida' : act.result}`}
          />
        </Stack>
      )}
      {summary?.next && <Text italic>{summary.next}</Text>}
      <table>
        <tbody>
          {rows
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <tr key={k}>
                <td style={{ paddingRight: 16 }}>
                  <Text color="secondary">{k}</Text>
                </td>
                <td>{v}</td>
              </tr>
            ))}
        </tbody>
      </table>
      {!!r.facts?.length && (
        <details>
          <summary>Evidencias ({r.facts.length})</summary>
          <ul>
            {r.facts.map((f) => (
              <li key={f.id}>
                <b>
                  {f.id} · {f.signal}
                </b>{' '}
                {f.detail}
              </li>
            ))}
          </ul>
        </details>
      )}
      {!!d.value.timeline?.length && (
        <details>
          <summary>Linha do tempo</summary>
          <ul>
            {d.value.timeline
              .filter((e) => e.kind !== 'message')
              .map((e, n) => (
                <li key={n}>
                  {when(e.at)} {e.kind} {e.data?.operation || e.data?.summary || ''}
                </li>
              ))}
          </ul>
        </details>
      )}
    </Stack>
  );
}
