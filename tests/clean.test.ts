import { describe, expect, it } from 'vitest';
import { cleanRecords } from '@/lib/clean';
import { getDataset } from '@/lib/data';

const row = (o: Record<string, unknown> = {}) => ({
  date: '2026-10-01', service: 'svc-a', region: 'r1', requests: 1000, errors: 10, p95_ms: 100, cost_usd: 5, ...o,
});
const types = (r: ReturnType<typeof cleanRecords>) => r.issues.map((i) => i.type);

describe('cleanRecords', () => {
  it('drops exact duplicate rows', () => {
    const r = cleanRecords([row(), row()]);
    expect(r.records).toHaveLength(1);
    expect(types(r)).toEqual(['duplicate']);
  });

  it('normalises service name casing and whitespace', () => {
    const r = cleanRecords([row({ service: '  Svc-A ' })]);
    expect(r.records[0].service).toBe('svc-a');
    expect(types(r)).toEqual(['name-normalised']);
  });

  it('keeps a null p95 as null, never as 0', () => {
    const r = cleanRecords([row({ p95_ms: null })]);
    expect(r.records[0].p95_ms).toBeNull();
    expect(types(r)).toEqual(['missing-latency']);
  });

  it('nulls a negative cost instead of sign-flipping it', () => {
    const r = cleanRecords([row({ cost_usd: -12.5 })]);
    expect(r.records[0].cost_usd).toBeNull();
    expect(types(r)).toEqual(['invalid-cost']);
  });

  it('drops rows that cannot be trusted at all', () => {
    const r = cleanRecords([row({ date: '2026-13-40' }), row({ requests: '1000' }), row({ errors: 2000 }), row({ service: '' }), 42]);
    expect(r.records).toHaveLength(0);
    expect(types(r)).toEqual(Array(5).fill('invalid-row'));
  });

  it('reports days a service is missing', () => {
    const r = cleanRecords([row(), row({ date: '2026-10-03' })]);
    expect(r.issues.map((i) => [i.type, i.date])).toEqual([['gap', '2026-10-02']]);
  });

  it('reassigns a mislabelled row to the service it fits that is missing that day', () => {
    const days = ['2026-10-01', '2026-10-02', '2026-10-03'];
    const r = cleanRecords([
      ...days.map((date) => row({ date, service: 'small', requests: 1000 })),
      ...days.slice(0, 2).map((date) => row({ date, service: 'big', requests: 50000 })),
      // second "small" row on 10-03 with big-like volume; "big" has no 10-03 row
      row({ date: '2026-10-03', service: 'Small', requests: 52000 }),
    ]);
    expect(r.records.find((x) => x.service === 'big' && x.date === '2026-10-03')?.requests).toBe(52000);
    expect(r.records.find((x) => x.service === 'small' && x.date === '2026-10-03')?.requests).toBe(1000);
    expect(types(r)).toContain('reassigned');
    expect(types(r)).not.toContain('gap');
  });

  it('quarantines a conflicting row that fits no other service instead of guessing', () => {
    const r = cleanRecords([row(), row({ date: '2026-10-02' }), row({ date: '2026-10-02', requests: 999999 })]);
    expect(r.records).toHaveLength(2);
    expect(types(r)).toContain('conflict');
  });

  it('rejects input that is not an array', () => {
    expect(() => cleanRecords({ rows: [] })).toThrow(TypeError);
  });
});

describe('the real file', () => {
  it('finds every rough edge and leaves 30 clean days per service', () => {
    const { records, issues, stats } = getDataset();
    expect(stats).toEqual({ inputRows: 241, outputRows: 240 });
    const perService = new Map<string, number>();
    for (const r of records) perService.set(r.service, (perService.get(r.service) ?? 0) + 1);
    expect(perService.size).toBe(8);
    expect([...perService.values()].every((n) => n === 30)).toBe(true);
    expect(issues.map((i) => i.type).sort()).toEqual([
      'duplicate', 'invalid-cost', 'missing-latency', 'missing-latency', 'name-normalised', 'reassigned',
    ]);
    expect(records.find((r) => r.service === 'web-gateway' && r.date === '2026-10-19')?.requests).toBe(588035);
  });
});
