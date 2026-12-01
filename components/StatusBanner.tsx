import { day, type ServiceAlert } from '@/lib/format';

interface Props {
  alerts: ServiceAlert[];
  total: number;
  window: [string, string] | null;
}

/** One sentence that answers "is anything wrong?" before the reader looks at anything else. */
export function StatusBanner({ alerts, total, window }: Props) {
  const n = alerts.length;
  return (
    <section className={`hero ${n ? 'bad' : 'ok'}`} aria-live="polite">
      <div className="hero-icon" aria-hidden="true">
        {n ? '!' : '✓'}
      </div>
      <div className="hero-text">
        <p className="hero-title">
          {n ? (
            <>
              {n} of {total} services need{n === 1 ? 's' : ''} attention:{' '}
              {alerts.map((g, i) => (
                <span key={g.service}>
                  {i > 0 && '; '}
                  <strong>{g.service}</strong> is {g.items.map((a) => a.label).join(' and ')}
                  {g.since && ` since ${day(g.since)}`}
                </span>
              ))}
              .
            </>
          ) : (
            `All ${total} services look normal compared with last week.`
          )}
        </p>
        {window && (
          <p className="hero-sub">
            “This week” means {day(window[0])} – {day(window[1])}, compared with the 7 days before.
          </p>
        )}
      </div>
      <div className="hero-counts">
        {n > 0 && (
          <span className="pill critical">
            <span className="dot" />
            {n} need{n === 1 ? 's' : ''} attention
          </span>
        )}
        <span className="pill good">
          <span className="dot" />
          {total - n} normal
        </span>
      </div>
    </section>
  );
}
