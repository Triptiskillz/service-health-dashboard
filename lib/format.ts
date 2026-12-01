// Display helpers. Fixed locale + UTC so server-rendered HTML and the browser agree
// (a locale-dependent date would cause a hydration mismatch).
import type { Attention, Severity } from './types';

const LOCALE = 'en-US';

export const pct = (v: number | null | undefined, digits = 2) => (v == null ? '—' : `${(v * 100).toFixed(digits)}%`);
export const ms = (v: number | null | undefined) =>
  v == null ? '—' : `${Math.round(v).toLocaleString(LOCALE)} ms`;
export const usd = (v: number | null | undefined) =>
  v == null ? '—' : `$${v.toLocaleString(LOCALE, { maximumFractionDigits: 0 })}`;
export const num = (v: number | null | undefined) => (v == null ? '—' : Math.round(v).toLocaleString(LOCALE));
export const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric', timeZone: 'UTC' });

export type DeltaTone = '' | 'worse' | 'better';

/** Every metric on this page is "up is worse". Arrow + words, never colour alone. */
export function delta(cur: number | null | undefined, prev: number | null | undefined, flatBand: number) {
  if (cur == null || prev == null || prev === 0) return { text: 'no earlier week', tone: '' as DeltaTone };
  const r = cur / prev - 1;
  if (Math.abs(r) < flatBand)
    return { text: `→ normal (${r >= 0 ? '+' : ''}${(r * 100).toFixed(0)}%)`, tone: '' as DeltaTone };
  return r > 0
    ? { text: `▲ ${(r * 100).toFixed(0)}% worse`, tone: 'worse' as DeltaTone }
    : { text: `▼ ${Math.abs(r * 100).toFixed(0)}% better`, tone: 'better' as DeltaTone };
}

export interface ServiceAlert {
  service: string;
  items: Attention[];
  since: string | null;
  severity: Severity;
}

/** One entry per flagged service: earliest start date, worst severity. */
export function groupAttention(items: Attention[]): ServiceAlert[] {
  const by = new Map<string, ServiceAlert>();
  for (const a of items) {
    const g = by.get(a.service) ?? { service: a.service, items: [], since: a.since, severity: a.severity };
    g.items.push(a);
    if (a.since && (!g.since || a.since < g.since)) g.since = a.since;
    if (a.severity === 'critical') g.severity = 'critical';
    by.set(a.service, g);
  }
  return [...by.values()];
}

export const severityLabel = (s: Severity) => (s === 'critical' ? 'Urgent' : 'Keep an eye on');
