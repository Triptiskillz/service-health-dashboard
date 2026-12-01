import { describe, expect, it } from 'vitest';
import { addDays } from '@/lib/dates';
import { getDataset } from '@/lib/data';
import { aggregate, attention, daily, summary } from '@/lib/metrics';
import type { UsageRecord } from '@/lib/types';

const rec = (o: Partial<UsageRecord>): UsageRecord => ({
  date: '2026-10-01', service: 's', region: null, requests: 100, errors: 0, p95_ms: 100, cost_usd: 1, ...o,
});

const data = getDataset();

describe('aggregate', () => {
  it('computes error rate as total errors / total requests, not an average of daily rates', () => {
    const a = aggregate([rec({ date: 'd1', requests: 1000, errors: 100 }), rec({ date: 'd2', requests: 9000, errors: 0 })]);
    expect(a.errorRate).toBe(0.01); // the daily-average would wrongly give 5%
  });

  it('leaves missing p95 and invalid cost out of the figures instead of counting zero', () => {
    const a = aggregate([rec({ date: 'd1', p95_ms: 200, cost_usd: 10 }), rec({ date: 'd2', p95_ms: null, cost_usd: null })]);
    expect(a.p95).toBe(200);
    expect(a.cost).toBe(10);
    expect(a.missingP95).toBe(1);
    expect(a.missingCost).toBe(1);
  });

  it('shows a day with an unusable cost as a gap, not an artificially low total', () => {
    const d = daily([rec({ service: 'a', cost_usd: 10 }), rec({ service: 'b', cost_usd: null })]);
    expect(d[0].cost).toBeNull();
  });
});

describe('attention', () => {
  it('flags a service that gets worse, with severity and start date', () => {
    const recs: UsageRecord[] = [];
    for (let i = 0; i < 21; i++) {
      const date = addDays('2026-10-01', i);
      recs.push(rec({ date, service: 'steady', requests: 1000, errors: 5 }));
      recs.push(rec({ date, service: 'sliding', requests: 1000, errors: i >= 16 ? 40 : 5 }));
    }
    expect(attention(recs).map((a) => [a.service, a.metric, a.severity, a.since])).toEqual([
      ['sliding', 'errorRate', 'critical', '2026-10-17'],
    ]);
  });

  it('flags only search on the real data, starting Oct 21', () => {
    const a = attention(data.records);
    expect([...new Set(a.map((x) => x.service))]).toEqual(['search']);
    expect(a.every((x) => x.since === '2026-10-21')).toBe(true);
  });

  it('raises no false alarm before the slide began', () => {
    expect(attention(data.records, { to: '2026-10-15' })).toEqual([]);
  });

  it('makes no comparison with too little history', () => {
    expect(attention(data.records, { from: '2026-10-25' })).toEqual([]);
  });
});

describe('summary', () => {
  it('changes the headline with the service filter but keeps the table and alerts for all services', () => {
    const all = summary(data.records);
    const one = summary(data.records, { service: 'ledger' });
    expect(one.services).toHaveLength(8);
    expect(one.attention).toEqual(all.attention);
    expect(one.period.rows).toBe(30);
  });
});
