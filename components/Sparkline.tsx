const W = 120;
const H = 30;
const PAD = 3;

/** Small inline trend line. Gaps (null) break the line instead of dropping to zero. */
export function Sparkline({ values, bad = false }: { values: (number | null)[]; bad?: boolean }) {
  const pts = values.filter((v): v is number => v != null);
  if (pts.length < 2) return <svg className="spark" aria-hidden="true" />;

  const max = Math.max(...pts);
  const min = Math.min(...pts);
  const x = (i: number) => (i / (values.length - 1)) * W;
  const y = (v: number) => H - PAD - ((v - min) / (max - min || 1)) * (H - PAD * 2);

  let line = '';
  let area = '';
  let segStart = -1;
  const closeArea = (end: number) => (area += `L${x(end).toFixed(1)},${H}L${x(segStart).toFixed(1)},${H}Z`);
  values.forEach((v, i) => {
    if (v == null) {
      if (segStart >= 0) closeArea(i - 1);
      segStart = -1;
      return;
    }
    const pt = `${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    if (segStart < 0) {
      segStart = i;
      line += `M${pt}`;
      area += `M${x(i).toFixed(1)},${H}L${pt}`;
    } else {
      line += `L${pt}`;
      area += `L${pt}`;
    }
  });
  if (segStart >= 0) closeArea(values.length - 1);

  return (
    <svg className={`spark${bad ? ' bad' : ''}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <path className="a" d={area} />
      <path className="l" d={line} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
