import { day, ms, pct, severityLabel, usd, type ServiceAlert } from '@/lib/format';
import type { Metric, ServiceSummary } from '@/lib/types';
import { Sparkline } from './Sparkline';

const TEXT: Record<Metric, { title: string; unit: string; format: (v: number) => string }> = {
  errorRate: { title: 'Failing more often', unit: 'of requests failed', format: (v) => pct(v) },
  p95: { title: 'Getting slower', unit: 'for the slowest 5%', format: ms },
  cost: { title: 'Costing more', unit: 'spent', format: usd },
};

interface Props {
  alerts: ServiceAlert[];
  services: ServiceSummary[];
  selected: string | null;
  onFocus: (service: string) => void;
}

export function ProblemCards({ alerts, services, selected, onFocus }: Props) {
  if (!alerts.length) {
    return (
      <div className="card all-clear">
        <span className="pill good">
          <span className="dot" />
          No problems
        </span>
        No service is clearly worse than last week.
      </div>
    );
  }
  const byName = new Map(services.map((s) => [s.service, s]));
  return (
    <div className="problems">
      {alerts.map((g) => {
        const series = byName.get(g.service)?.daily ?? [];
        return (
          <article key={g.service} className={`card problem ${g.severity}`}>
            <div className="problem-head">
              <h3>{g.service}</h3>
              <span className={`pill ${g.severity}`}>
                <span className="dot" />
                {severityLabel(g.severity)}
              </span>
              {g.since && <span className="pill">Started {day(g.since)}</span>}
              <button type="button" className="btn small" onClick={() => onFocus(g.service)} disabled={selected === g.service}>
                {selected === g.service ? 'Showing' : 'Show service'}
              </button>
            </div>
            <div className="problem-metrics">
              {g.items.map((a) => {
                const t = TEXT[a.metric];
                return (
                  <div key={a.metric} className="metric">
                    <span className="metric-label">{t.title}</span>
                    <Sparkline values={series.map((d) => d[a.metric])} bad />
                    <span className="metric-change">
                      {t.format(a.previous)} → <b>{t.format(a.current)}</b> {t.unit} · <b>{a.ratio.toFixed(1)}×</b> worse
                    </span>
                  </div>
                );
              })}
            </div>
          </article>
        );
      })}
    </div>
  );
}
