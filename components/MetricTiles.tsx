import { delta, ms, num, pct, usd } from '@/lib/format';
import type { DailyPoint, Metric, Windows } from '@/lib/types';
import { DeltaBadge } from './DeltaBadge';
import { Sparkline } from './Sparkline';

interface Props {
  headline: Windows | null;
  daily: DailyPoint[];
  flatBand: number;
}

export function MetricTiles({ headline, daily, flatBand }: Props) {
  if (!headline) return <p className="muted">No data for this selection.</p>;
  const c = headline.current;
  const p = headline.previous;
  const perMillion = c.requests && c.cost != null ? ` $${((c.cost / c.requests) * 1e6).toFixed(0)} per million requests.` : '';

  const tiles: { metric: Metric; label: string; format: (v: number | null) => string; note: string }[] = [
    {
      metric: 'errorRate',
      label: 'Failed requests',
      format: (v) => pct(v),
      note: `How often requests failed. Lower is better. ${num(c.errors)} of ${num(c.requests)} requests.`,
    },
    {
      metric: 'p95',
      label: 'Speed (slowest 5%)',
      format: ms,
      note: `95% of requests were faster than this. Lower is better.${c.missingP95 ? ` ${c.missingP95} day(s) had no speed data.` : ''}`,
    },
    {
      metric: 'cost',
      label: 'Cost (7 days)',
      format: usd,
      note: `Total spend this week.${perMillion}${c.missingCost ? ` ${c.missingCost} day(s) with a wrong cost left out.` : ''}`,
    },
  ];

  return (
    <div className="tiles">
      {tiles.map((t) => {
        const cur = c[t.metric];
        const prev = p?.[t.metric] ?? null;
        return (
          <div key={t.metric} className="card tile">
            <div className="tile-top">
              <span className="label">{t.label}</span>
              <DeltaBadge cur={cur} prev={prev} flatBand={flatBand} />
            </div>
            <div className="value">{t.format(cur)}</div>
            <div className="prev">Last week: {t.format(prev)}</div>
            <Sparkline values={daily.map((d) => d[t.metric])} bad={delta(cur, prev, flatBand).tone === 'worse'} />
            <div className="note">{t.note}</div>
          </div>
        );
      })}
    </div>
  );
}
