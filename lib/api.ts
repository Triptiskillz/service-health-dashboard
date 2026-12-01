// Request → response mapping, shared by the route handlers and the page.
// Pure (takes data, returns status + body), so it is tested without a server.
import { FLAT_BAND, WINDOW_DAYS } from './config';
import { isValidDate } from './dates';
import { summary } from './metrics';
import type { CleanResult, Filters, Meta, Summary } from './types';

export type ApiResult<T> = { ok: true; status: 200; body: T } | { ok: false; status: 400; body: { error: string } };

const bad = (error: string) => ({ ok: false, status: 400, body: { error } }) as const;

export const listServices = (data: CleanResult) => [...new Set(data.records.map((r) => r.service))].sort();

export function buildMeta(data: CleanResult): Meta {
  const dates = data.records.map((r) => r.date);
  return {
    services: listServices(data),
    range: { from: dates[0] ?? null, to: dates[dates.length - 1] ?? null },
    stats: data.stats,
    issues: data.issues,
    config: { flatBand: FLAT_BAND, windowDays: WINDOW_DAYS },
  };
}

/** Validate filters. Unknown service, malformed dates or from > to are 400s with a readable reason. */
export function parseFilters(
  data: CleanResult,
  get: (key: string) => string | null | undefined
): { ok: true; filters: Filters } | { ok: false; error: string } {
  const service = get('service') || '';
  const from = get('from') || '';
  const to = get('to') || '';
  if (service && !listServices(data).includes(service)) return { ok: false, error: `Unknown service "${service}"` };
  if (from && !isValidDate(from)) return { ok: false, error: '"from" must be YYYY-MM-DD' };
  if (to && !isValidDate(to)) return { ok: false, error: '"to" must be YYYY-MM-DD' };
  if (from && to && from > to) return { ok: false, error: '"from" is after "to"' };
  return { ok: true, filters: { service, from, to } };
}

export function summaryResponse(data: CleanResult, params: URLSearchParams): ApiResult<Summary> {
  const parsed = parseFilters(data, (k) => params.get(k));
  if (!parsed.ok) return bad(parsed.error);
  return { ok: true, status: 200, body: summary(data.records, parsed.filters) };
}
