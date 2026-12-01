// Calls the real Next.js route handlers (no server needed: they are plain functions).
import { describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// `connection()` needs a live Next.js request scope; outside Next it is a no-op for our purposes.
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  connection: async () => {},
}));

import { GET as health } from '@/app/api/health/route';
import { GET as meta } from '@/app/api/meta/route';
import { GET as summary } from '@/app/api/summary/route';
import type { Meta, Summary } from '@/lib/types';

const req = (query = '') => new NextRequest(`http://localhost/api/summary${query}`);

describe('GET /api/health', () => {
  it('reports ok with row and issue counts', async () => {
    const res = await health();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', rows: 240, issues: 6 });
  });
});

describe('GET /api/meta', () => {
  it('lists services, range, issues and thresholds', async () => {
    const body: Meta = await (await meta()).json();
    expect(body.services).toHaveLength(8);
    expect(body.range).toEqual({ from: '2026-10-01', to: '2026-10-30' });
    expect(body.issues).toHaveLength(6);
    expect(body.config).toEqual({ flatBand: 0.1, windowDays: 7 });
  });
});

describe('GET /api/summary', () => {
  it('returns the headline and flags search', async () => {
    const res = await summary(req('?service=search'));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const body: Summary = await res.json();
    expect(body.dataThrough).toBe('2026-10-30');
    expect(body.headline!.current.errorRate!).toBeGreaterThan(body.headline!.previous!.errorRate!);
    expect(body.attention.some((a) => a.service === 'search')).toBe(true);
  });

  it('narrows the period with a date range', async () => {
    const body: Summary = await (await summary(req('?from=2026-10-10&to=2026-10-16'))).json();
    expect(body.period.days).toBe(7);
    expect(body.dataThrough).toBe('2026-10-16');
  });

  it.each(['?service=nope', '?from=yesterday', '?to=2026-02-30', '?from=2026-10-20&to=2026-10-01'])(
    'rejects %s with a readable 400',
    async (q) => {
      const res = await summary(req(q));
      expect(res.status).toBe(400);
      expect((await res.json()).error).toEqual(expect.any(String));
    }
  );
});
