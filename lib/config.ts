import type { Metric } from './types';

// Every tunable number in one place. Change these, not the logic.

/** "This week" = last WINDOW_DAYS of the selected range, compared with the WINDOW_DAYS before it. */
export const WINDOW_DAYS = 7;

/** Minimum days of history in the previous window before we compare at all. */
export const MIN_PREVIOUS_DAYS = 3;

interface Rule {
  ratio: number;
  minAbs?: number;
  label: string;
}

/** When a service is flagged as getting worse (this week ÷ last week). */
export const RULES: Readonly<Record<Metric, Readonly<Rule>>> = {
  errorRate: { ratio: 1.5, minAbs: 0.001, label: 'failing more often' }, // +50% and ≥ +0.1 pp
  p95: { ratio: 1.3, label: 'getting slower' }, // +30%
  cost: { ratio: 1.3, label: 'costing more' }, // +30%
};

/** A flag becomes "critical" (Urgent) once a metric has at least doubled. */
export const CRITICAL_RATIO = 2;

/** Week-over-week moves smaller than this are shown as "normal" (day-to-day noise is ~±10%). */
export const FLAT_BAND = 0.1;

/**
 * Data cleaning: a mislabelled row is only moved to another service if its request
 * volume is within this fraction of that service's median daily volume.
 */
export const REASSIGN_TOLERANCE = 0.35;
