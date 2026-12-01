// Turns the raw usage rows into rows we can trust, and records every fix it made.
// Pure function: no I/O, so it is easy to test.
import { REASSIGN_TOLERANCE } from './config';
import { addDays, isValidDate, median } from './dates';
import type { CleanResult, DataIssue, IssueType, UsageRecord } from './types';

type RawRow = Record<string, unknown>;
interface Candidate extends UsageRecord {
  raw: RawRow;
}

const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const isPositive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const isNonNegative = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

export function cleanRecords(raw: unknown): CleanResult {
  if (!Array.isArray(raw)) throw new TypeError('Expected an array of usage rows');
  const issues: DataIssue[] = [];
  const note = (type: IssueType, row: RawRow | null, detail: string, action: string) =>
    issues.push({ type, date: str(row?.date), service: str(row?.service), detail, action });

  // 1. Validate and normalise each row on its own.
  const valid: Candidate[] = [];
  raw.forEach((value: unknown, i) => {
    if (!value || typeof value !== 'object') return note('invalid-row', null, `Row ${i} is not an object`, 'dropped');
    const r = value as RawRow;
    if (!isValidDate(r.date)) return note('invalid-row', r, `Row ${i}: bad date ${JSON.stringify(r.date)}`, 'dropped');
    if (typeof r.service !== 'string' || !r.service.trim())
      return note('invalid-row', r, `Row ${i}: missing service name`, 'dropped');
    if (!isCount(r.requests) || !isCount(r.errors))
      return note('invalid-row', r, `Row ${i}: requests/errors must be non-negative integers`, 'dropped');
    if (r.errors > r.requests)
      return note('invalid-row', r, `Row ${i}: errors (${r.errors}) exceed requests (${r.requests})`, 'dropped');

    const service = r.service.trim().toLowerCase();
    if (service !== r.service) note('name-normalised', r, `Service "${r.service}" normalised to "${service}"`, 'renamed');

    let p95: number | null = null;
    if (isPositive(r.p95_ms)) p95 = r.p95_ms;
    else note('missing-latency', r, `p95_ms is ${JSON.stringify(r.p95_ms)}`, 'kept row, excluded from latency stats');

    let cost: number | null = null;
    if (isNonNegative(r.cost_usd)) cost = r.cost_usd;
    else note('invalid-cost', r, `cost_usd is ${JSON.stringify(r.cost_usd)}`, 'kept row, excluded from cost totals');

    valid.push({
      date: r.date,
      service,
      region: typeof r.region === 'string' ? r.region.trim() : null,
      requests: r.requests,
      errors: r.errors,
      p95_ms: p95,
      cost_usd: cost,
      raw: r,
    });
  });

  // 2. Drop exact duplicates and find rows that collide on (date, service).
  const byKey = new Map<string, Candidate>();
  const collisions: [Candidate, Candidate][] = [];
  const key = (r: { date: string; service: string }) => `${r.date}|${r.service}`;
  const sig = (r: Candidate) => JSON.stringify([r.region, r.requests, r.errors, r.p95_ms, r.cost_usd]);
  for (const r of valid) {
    const existing = byKey.get(key(r));
    if (!existing) byKey.set(key(r), r);
    else if (sig(existing) === sig(r)) note('duplicate', r.raw, 'Exact duplicate row', 'dropped copy');
    else collisions.push([existing, r]);
  }

  // 3. Resolve collisions. Per-service volume baseline comes from rows that are not in doubt.
  const doubtful = new Set(collisions.flat());
  const volumes = new Map<string, number[]>();
  for (const r of byKey.values()) {
    if (doubtful.has(r)) continue;
    volumes.set(r.service, [...(volumes.get(r.service) ?? []), r.requests]);
  }
  const medians = new Map([...volumes].map(([s, xs]) => [s, median(xs)]));
  const deviation = (r: Candidate, service: string) => {
    const m = medians.get(service);
    return m ? Math.abs(r.requests - m) / m : Infinity;
  };
  const hasRow = (service: string, date: string) => byKey.has(key({ service, date }));

  for (const [a, b] of collisions) {
    // Keep whichever row looks more like its service; the other is the suspect.
    const [keep, suspect] = deviation(a, a.service) <= deviation(b, b.service) ? [a, b] : [b, a];
    byKey.set(key(keep), keep);

    const target = [...medians.keys()]
      .filter((s) => s !== suspect.service && !hasRow(s, suspect.date))
      .map((s) => ({ s, dev: deviation(suspect, s) }))
      .filter((c) => c.dev <= REASSIGN_TOLERANCE)
      .sort((x, y) => x.dev - y.dev)[0]?.s;

    if (target) {
      byKey.set(key({ service: target, date: suspect.date }), { ...suspect, service: target });
      note(
        'reassigned',
        suspect.raw,
        `Labelled "${String(suspect.raw.service)}" but ${suspect.service} already has a row for ${suspect.date}. ` +
          `Its volume (${suspect.requests.toLocaleString('en-US')} req) fits ${target}, which has no row that day.`,
        `reassigned to ${target}`
      );
    } else {
      note('conflict', suspect.raw, `Conflicting second row for ${suspect.service} on ${suspect.date}`, 'quarantined');
    }
  }

  const records: UsageRecord[] = [...byKey.values()]
    .map((c) => ({
      date: c.date,
      service: c.service,
      region: c.region,
      requests: c.requests,
      errors: c.errors,
      p95_ms: c.p95_ms,
      cost_usd: c.cost_usd,
    }))
    .sort((x, y) => x.date.localeCompare(y.date) || x.service.localeCompare(y.service));

  // 4. Report gaps (days a service has no row) across the overall date range.
  if (records.length) {
    const first = records[0].date;
    const last = records[records.length - 1].date;
    for (const s of new Set(records.map((r) => r.service))) {
      const have = new Set(records.filter((r) => r.service === s).map((r) => r.date));
      for (let d = first; d <= last; d = addDays(d, 1)) {
        if (!have.has(d)) note('gap', { date: d, service: s }, 'No data for this day', 'left empty (not interpolated)');
      }
    }
  }

  return { records, issues, stats: { inputRows: raw.length, outputRows: records.length } };
}
