import { CRITICAL_RATIO, MIN_PREVIOUS_DAYS, RULES, WINDOW_DAYS } from './config';
import { addDays, median } from './dates';
import type {
  Aggregate,
  Attention,
  DailyPoint,
  Filters,
  Metric,
  ServiceSummary,
  Summary,
  UsageRecord,
  Windows,
} from './types';

export function filterRecords(records: UsageRecord[], { service, from, to }: Filters = {}): UsageRecord[] {
  return records.filter(
    (r) => (!service || r.service === service) && (!from || r.date >= from) && (!to || r.date <= to)
  );
}

const latestDate = (rows: UsageRecord[]): string | null =>
  rows.reduce<string | null>((m, r) => (m === null || r.date > m ? r.date : m), null);

/**
 * Combine rows into one figure set. Error rate is errors / requests (not an average of
 * daily rates). p95 cannot be combined exactly from daily p95s, so we use a
 * request-weighted mean of the days that report it — an approximation, labelled as such.
 */
export function aggregate(rows: UsageRecord[]): Aggregate {
  let requests = 0, errors = 0, cost = 0, costRows = 0, latWeight = 0, latSum = 0, latRows = 0;
  for (const r of rows) {
    requests += r.requests;
    errors += r.errors;
    if (r.cost_usd != null) { cost += r.cost_usd; costRows++; }
    if (r.p95_ms != null) { latSum += r.p95_ms * r.requests; latWeight += r.requests; latRows++; }
  }
  return {
    days: new Set(rows.map((r) => r.date)).size,
    rows: rows.length,
    requests,
    errors,
    errorRate: requests ? errors / requests : null,
    p95: latWeight ? latSum / latWeight : null,
    cost: costRows ? cost : null,
    missingCost: rows.length - costRows,
    missingP95: rows.length - latRows,
  };
}

export function daily(rows: UsageRecord[]): DailyPoint[] {
  const byDate = new Map<string, UsageRecord[]>();
  for (const r of rows) byDate.set(r.date, [...(byDate.get(r.date) ?? []), r]);
  return [...byDate.keys()].sort().map((date) => {
    const a = aggregate(byDate.get(date)!);
    // A day with any unusable cost shows as a gap, not as an artificially low total.
    return { date, requests: a.requests, errors: a.errors, errorRate: a.errorRate, p95: a.p95, cost: a.missingCost ? null : a.cost };
  });
}

/** "This week" (last WINDOW_DAYS ending at `end`) vs the WINDOW_DAYS before it. */
export function windows(rows: UsageRecord[], end: string): Windows {
  const curFrom = addDays(end, -(WINDOW_DAYS - 1));
  const prevTo = addDays(end, -WINDOW_DAYS);
  const prevFrom = addDays(end, -(2 * WINDOW_DAYS - 1));
  const cur = rows.filter((r) => r.date >= curFrom && r.date <= end);
  const prev = rows.filter((r) => r.date >= prevFrom && r.date <= prevTo);
  return {
    window: { current: [curFrom, end], previous: [prevFrom, prevTo] },
    current: aggregate(cur),
    // Too little history makes the comparison meaningless, so report none.
    previous: new Set(prev.map((r) => r.date)).size >= MIN_PREVIOUS_DAYS ? aggregate(prev) : null,
  };
}

const ratio = (cur: number | null, prev: number | null) =>
  cur != null && prev != null && prev > 0 ? cur / prev : null;

/** First day of the current unbroken run where the daily value sat above `threshold`. */
function onset(series: DailyPoint[], metric: Metric, threshold: number, end: string): string | null {
  let start: string | null = null;
  for (let i = series.length - 1; i >= 0; i--) {
    if (series[i].date > end) continue;
    const v = series[i][metric];
    if (v != null && v > threshold) start = series[i].date;
    else if (v != null) break; // missing values don't break the run
  }
  return start;
}

export function attention(records: UsageRecord[], { from, to }: Filters = {}): Attention[] {
  const rows = filterRecords(records, { from, to });
  const end = latestDate(rows);
  if (!end) return [];
  const out: Attention[] = [];

  for (const service of [...new Set(rows.map((r) => r.service))].sort()) {
    const sRows = rows.filter((r) => r.service === service);
    const { current, previous, window } = windows(sRows, end);
    if (!previous) continue;
    const series = daily(sRows);
    // Baseline for "since when" = all days before the current week. Using only the
    // previous week would miss the start of a slide that began inside that week.
    const history = series.filter((d) => d.date < window.current[0]);

    for (const metric of ['errorRate', 'p95', 'cost'] as const) {
      const rule = RULES[metric];
      const cur = current[metric];
      const prev = previous[metric];
      const r = ratio(cur, prev);
      if (r == null || cur == null || prev == null || r < rule.ratio) continue;
      if (rule.minAbs && cur - prev < rule.minAbs) continue;
      const baseline = median(history.map((d) => d[metric]).filter((v): v is number => v != null));
      out.push({
        service,
        metric,
        label: rule.label,
        severity: r >= CRITICAL_RATIO ? 'critical' : 'warning',
        current: cur,
        previous: prev,
        ratio: r,
        since: baseline != null ? onset(series, metric, baseline * rule.ratio, end) : null,
      });
    }
  }
  const rank = { critical: 0, warning: 1 } as const;
  return out.sort((a, b) => rank[a.severity] - rank[b.severity] || b.ratio - a.ratio);
}

export function summary(records: UsageRecord[], { service, from, to }: Filters = {}): Summary {
  const ranged = filterRecords(records, { from, to });
  const selected = filterRecords(ranged, { service });
  const end = latestDate(selected);

  const services: ServiceSummary[] = [...new Set(ranged.map((r) => r.service))].sort().map((s) => {
    const sRows = ranged.filter((r) => r.service === s);
    const w = end ? windows(sRows, end) : { current: aggregate([]), previous: null };
    return {
      service: s,
      region: [...new Set(sRows.map((r) => r.region).filter(Boolean))].join(', '),
      current: w.current,
      previous: w.previous,
      daily: daily(sRows).map(({ date, errorRate, p95, cost }) => ({ date, errorRate, p95, cost })),
    };
  });

  return {
    filters: { service: service || null, from: from || null, to: to || null },
    dataThrough: end,
    period: aggregate(selected),
    headline: end ? windows(selected, end) : null,
    daily: daily(selected),
    services,
    attention: attention(records, { from, to }),
  };
}
