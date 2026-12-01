import type { DataIssue, IssueType, Meta } from '@/lib/types';

const LABELS: Record<IssueType, [icon: string, title: string]> = {
  duplicate: ['⧉', 'Duplicate row'],
  'name-normalised': ['Aa', 'Service name fixed'],
  reassigned: ['⇄', 'Row under the wrong service'],
  'missing-latency': ['∅', 'Missing speed value'],
  'invalid-cost': ['$', 'Impossible cost'],
  gap: ['…', 'Missing day'],
  conflict: ['!', 'Conflicting row'],
  'invalid-row': ['✕', 'Invalid row'],
};

export function DataFixes({ issues, stats }: { issues: DataIssue[]; stats: Meta['stats'] }) {
  const sorted = [...issues].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return (
    <section aria-labelledby="dq-h">
      <div className="section-head">
        <h2 id="dq-h">Data fixes</h2>
        <p className="section-note">
          {issues.length} problem{issues.length === 1 ? '' : 's'} handled · {stats.inputRows} rows in the file →{' '}
          {stats.outputRows} used
        </p>
      </div>
      <p className="dq-intro">
        The raw file had some mistakes. They were fixed or set aside before any number on this page was calculated.
        Nothing was guessed.
      </p>
      {sorted.length ? (
        <div className="dq">
          {sorted.map((i, idx) => {
            const [icon, title] = LABELS[i.type];
            return (
              <div key={`${i.type}-${i.date}-${i.service}-${idx}`} className="card fix">
                <span className="fix-icon" aria-hidden="true">
                  {icon}
                </span>
                <span className="fix-title">{title}</span>
                <span className="fix-where">
                  {i.date} · {i.service}
                </span>
                <span className="fix-detail">
                  {i.detail} → <span className="fix-action">{i.action}</span>
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="muted">No problems found in the data.</p>
      )}
    </section>
  );
}
