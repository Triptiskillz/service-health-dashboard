// Shared shapes for the data pipeline and the API. The UI imports these too,
// so a change to the API response is a compile error on the page, not a runtime surprise.

/** One cleaned service-day. `null` means "not usable", never zero. */
export interface UsageRecord {
  date: string; // YYYY-MM-DD
  service: string; // lowercase, trimmed
  region: string | null;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number | null;
}

export type IssueType =
  | 'invalid-row'
  | 'name-normalised'
  | 'missing-latency'
  | 'invalid-cost'
  | 'duplicate'
  | 'reassigned'
  | 'conflict'
  | 'gap';

/** Something the cleaner found and what it did about it. */
export interface DataIssue {
  type: IssueType;
  date: string | null;
  service: string | null;
  detail: string;
  action: string;
}

export interface CleanResult {
  records: UsageRecord[];
  issues: DataIssue[];
  stats: { inputRows: number; outputRows: number };
}

export interface Aggregate {
  days: number;
  rows: number;
  requests: number;
  errors: number;
  errorRate: number | null;
  /** Request-weighted mean of daily p95 — an approximation, see README. */
  p95: number | null;
  cost: number | null;
  missingCost: number;
  missingP95: number;
}

export interface DailyPoint {
  date: string;
  requests: number;
  errors: number;
  errorRate: number | null;
  p95: number | null;
  cost: number | null;
}

export type Metric = 'errorRate' | 'p95' | 'cost';
export type Severity = 'critical' | 'warning';

export interface Windows {
  window: { current: [string, string]; previous: [string, string] };
  current: Aggregate;
  previous: Aggregate | null;
}

export interface ServiceSummary {
  service: string;
  region: string;
  current: Aggregate;
  previous: Aggregate | null;
  daily: Pick<DailyPoint, 'date' | 'errorRate' | 'p95' | 'cost'>[];
}

export interface Attention {
  service: string;
  metric: Metric;
  label: string;
  severity: Severity;
  current: number;
  previous: number;
  ratio: number;
  since: string | null;
}

export interface Filters {
  service?: string;
  from?: string;
  to?: string;
}

export interface Summary {
  filters: { service: string | null; from: string | null; to: string | null };
  dataThrough: string | null;
  period: Aggregate;
  headline: Windows | null;
  daily: DailyPoint[];
  services: ServiceSummary[];
  attention: Attention[];
}

export interface Meta {
  services: string[];
  range: { from: string | null; to: string | null };
  stats: CleanResult['stats'];
  issues: DataIssue[];
  config: { flatBand: number; windowDays: number };
}
