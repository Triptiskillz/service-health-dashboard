import { delta } from '@/lib/format';

export function DeltaBadge({ cur, prev, flatBand }: { cur: number | null; prev: number | null; flatBand: number }) {
  const d = delta(cur, prev, flatBand);
  return <span className={`delta ${d.tone}`}>{d.text}</span>;
}
