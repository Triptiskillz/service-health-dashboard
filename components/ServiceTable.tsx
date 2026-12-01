import { ms, num, pct, usd, type ServiceAlert } from '@/lib/format';
import type { ServiceSummary } from '@/lib/types';
import { DeltaBadge } from './DeltaBadge';
import { Sparkline } from './Sparkline';

interface Props {
  services: ServiceSummary[];
  alerts: ServiceAlert[];
  selected: string | null;
  search: string;
  flatBand: number;
  onSelect: (service: string) => void;
}

export function ServiceTable({ services, alerts, selected, search, flatBand, onSelect }: Props) {
  const flagged = new Map(alerts.map((g) => [g.service, g]));
  const q = search.trim().toLowerCase();
  const rows = services
    .filter((s) => !q || s.service.includes(q) || s.region.toLowerCase().includes(q))
    // Problems first, then alphabetical.
    .sort((a, b) => Number(flagged.has(b.service)) - Number(flagged.has(a.service)) || a.service.localeCompare(b.service));

  return (
    <div className="card table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Status</th>
            <th scope="col">Service</th>
            <th scope="col" className="num">Requests / day</th>
            <th scope="col" className="num">Failed requests</th>
            <th scope="col" className="num">Speed (slowest 5%)</th>
            <th scope="col" className="num">Cost (7 days)</th>
            <th scope="col">Failures, 30 days</th>
          </tr>
        </thead>
        <tbody>
          {!rows.length && (
            <tr>
              <td colSpan={7} className="empty">
                No service matches “{search}”.
              </td>
            </tr>
          )}
          {rows.map((s) => {
            const c = s.current;
            const p = s.previous;
            const g = flagged.get(s.service);
            return (
              <tr
                key={s.service}
                tabIndex={0}
                className={s.service === selected ? 'selected' : undefined}
                aria-selected={s.service === selected}
                onClick={() => onSelect(s.service)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(s.service);
                  }
                }}
              >
                <td>
                  {g ? (
                    <span className={`pill ${g.severity}`}>
                      <span className="dot" />
                      {g.severity === 'critical' ? 'Urgent' : 'Watch'}
                    </span>
                  ) : (
                    <span className="pill good">
                      <span className="dot" />
                      Normal
                    </span>
                  )}
                </td>
                <td>
                  <span className="svc">{s.service}</span>
                  <span className="region">{s.region}</span>
                </td>
                <td className="num">{num(c.days ? c.requests / c.days : null)}</td>
                <td className="num">
                  <span className="val">{pct(c.errorRate)}</span>
                  <DeltaBadge cur={c.errorRate} prev={p?.errorRate ?? null} flatBand={flatBand} />
                </td>
                <td className="num">
                  <span className="val">{ms(c.p95)}</span>
                  <DeltaBadge cur={c.p95} prev={p?.p95 ?? null} flatBand={flatBand} />
                </td>
                <td className="num">
                  <span className="val">{usd(c.cost)}</span>
                  <DeltaBadge cur={c.cost} prev={p?.cost ?? null} flatBand={flatBand} />
                </td>
                <td>
                  <Sparkline values={s.daily.map((d) => d.errorRate)} bad={Boolean(g)} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
