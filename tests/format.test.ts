import { describe, expect, it } from 'vitest';
import { day, delta, groupAttention } from '@/lib/format';
import type { Attention } from '@/lib/types';

describe('delta', () => {
  it('treats moves inside the noise band as normal', () => {
    expect(delta(1.05, 1, 0.1)).toEqual({ text: '→ normal (+5%)', tone: '' });
  });
  it('labels increases as worse and decreases as better (up is worse for every metric)', () => {
    expect(delta(2, 1, 0.1).tone).toBe('worse');
    expect(delta(0.5, 1, 0.1).tone).toBe('better');
  });
  it('says so when there is nothing to compare with', () => {
    expect(delta(1, null, 0.1).text).toBe('no earlier week');
  });
});

describe('groupAttention', () => {
  it('merges alerts per service, keeping the earliest start and worst severity', () => {
    const a = (o: Partial<Attention>): Attention => ({
      service: 'search', metric: 'p95', label: '', severity: 'warning', current: 2, previous: 1, ratio: 2, since: null, ...o,
    });
    const [g] = groupAttention([a({ since: '2026-10-22' }), a({ metric: 'errorRate', severity: 'critical', since: '2026-10-21' })]);
    expect(g.items).toHaveLength(2);
    expect(g.since).toBe('2026-10-21');
    expect(g.severity).toBe('critical');
  });
});

describe('day', () => {
  it('formats in UTC regardless of the machine time zone (no hydration mismatch)', () => {
    expect(day('2026-10-01')).toBe('Oct 1');
  });
});
