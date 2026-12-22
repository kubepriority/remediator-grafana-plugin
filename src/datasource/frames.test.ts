import { overviewHours } from '../api';
import { activityFrame, annotationFrame, approvalsFrame } from './frames';

describe('frames', () => {
  test('atividade gera 24 pontos terminando em at', () => {
    const at = '2026-12-20T12:00:00Z';
    const f = activityFrame('A', at, 24, [
      { bucket: 23, total: 2, open: 1, verified: 1, diagnosis: 0, uncertain: 0, other: 0, cost: 0.1 },
    ]);
    const time = f.fields[0].values;
    expect(time).toHaveLength(24);
    expect(time[0]).toBe(Date.parse(at) - 24 * 3600000);
    expect(f.fields.find((x) => x.name === 'total')!.values[23]).toBe(2);
    expect(f.fields.find((x) => x.name === 'total')!.values[0]).toBe(0);
  });

  test('periodo relativo nao pula para a janela seguinte', () => {
    const now = Date.now();
    const at = (h: number) => overviewHours(now - h * 3600000 - 50, now);
    expect([1, 3, 6, 24, 168, 720, 2000].map(at)).toEqual([1, 6, 6, 24, 168, 720, 720]);
  });

  test('fatias fora do periodo nao entram nos totais', () => {
    const at = '2026-12-20T12:00:00Z';
    const end = Date.parse(at);
    const all = Array.from({ length: 24 }, (_, bucket) => ({
      bucket,
      total: 1,
      open: 0,
      verified: 0,
      diagnosis: 0,
      uncertain: 0,
      other: 1,
      cost: 1,
    }));
    const sum = (from: number, to: number) =>
      activityFrame('A', at, 6, all, from, to)
        .fields.find((x) => x.name === 'other')!
        .values.reduce((a: number, b: number) => a + b, 0);
    expect(sum(end - 6 * 3600000, end)).toBe(24);
    expect(sum(end - 3 * 3600000, end)).toBe(12);
  });

  test('aprovacoes trazem pendencia numerica e incidente', () => {
    const base = {
      cluster: 'c',
      namespace: 'demo',
      workload: 'api',
      alert: 'Down',
      option_key: 'restart',
      summary: '',
    };
    const f = approvalsFrame('A', [
      { ...base, id: 'a', incident_id: 'i1', status: 'pending', created_at: '2026-12-20T10:00:00Z' },
      { ...base, id: 'b', incident_id: 'i2', status: 'executed', created_at: '2026-12-20T10:00:00Z' },
    ]);
    expect(f.fields.find((x) => x.name === 'pending')!.values).toEqual([1, 0]);
    expect(f.fields.find((x) => x.name === 'incident_id')!.values).toEqual(['i1', 'i2']);
  });

  test('annotation tem time, title, text e tags', () => {
    const f = annotationFrame('A', [
      {
        at: '2026-12-20T10:00:00Z',
        category: 'action',
        actor: 'remediator',
        cluster: 'c',
        namespace: 'demo',
        target: 'api',
        alert: 'Down',
        operation: 'restart',
        outcome: 'verified',
        detail: '',
        incident_id: 'i1',
        cost_usd: 0,
      },
    ]);
    expect(f.fields.map((x) => x.name)).toEqual(['time', 'title', 'text', 'tags']);
    expect(f.fields[1].values[0]).toBe('Acao: restart (verified)');
    expect(f.fields[3].values[0]).toEqual(['remediator', 'action', 'verified', 'demo']);
  });
});
