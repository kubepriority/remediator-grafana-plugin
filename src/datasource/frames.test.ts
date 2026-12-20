import { activityFrame, annotationFrame } from './frames';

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
