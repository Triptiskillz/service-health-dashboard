'use client';

import { useEffect, useRef, useState } from 'react';
import { day } from '@/lib/format';
import type { DailyPoint } from '@/lib/types';

interface Marker {
  date: string;
  label: string;
}

interface Props {
  title: string;
  unit: string;
  series: DailyPoint[];
  metric: 'errorRate' | 'p95';
  axisFormat: (v: number) => string;
  valueFormat: (v: number) => string;
  window: [string, string] | null;
  markers: Marker[];
}

const H = 210;
const M = { t: 18, r: 12, b: 24, l: 50 };

function niceMax(v: number) {
  if (!v) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v) ?? v;
}

/** One measure per chart: two measures means two charts, never a dual axis. */
export function TrendChart({ title, unit, series, metric, axisFormat, valueFormat, window, markers }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  const [hover, setHover] = useState<number | null>(null);

  // Draw at the real pixel width so text never stretches.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const values = series.map((d) => d[metric]);
  const present = values.filter((v): v is number => v != null);

  return (
    <figure className="card chart">
      <figcaption>
        <strong>{title}</strong>
        <span>{unit}</span>
      </figcaption>
      <div className="chart-body" ref={boxRef}>
        {!present.length ? (
          <p className="empty">No data.</p>
        ) : (
          <Plot
            width={width}
            series={series}
            values={values}
            max={niceMax(Math.max(...present))}
            axisFormat={axisFormat}
            valueFormat={valueFormat}
            window={window}
            markers={markers}
            title={title}
            hover={hover}
            onHover={setHover}
          />
        )}
      </div>
    </figure>
  );
}

interface PlotProps {
  width: number;
  series: DailyPoint[];
  values: (number | null)[];
  max: number;
  axisFormat: (v: number) => string;
  valueFormat: (v: number) => string;
  window: [string, string] | null;
  markers: Marker[];
  title: string;
  hover: number | null;
  onHover: (i: number | null) => void;
}

function Plot({ width: W, series, values, max, axisFormat, valueFormat, window, markers, title, hover, onHover }: PlotProps) {
  const iw = W - M.l - M.r;
  const ih = H - M.t - M.b;
  const n = series.length;
  const x = (i: number) => M.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v: number) => M.t + ih - (v / max) * ih;
  const step = n > 1 ? x(1) - x(0) : iw;

  // Line + area, broken at missing days.
  let line = '';
  let area = '';
  let segStart = -1;
  let lastI = -1;
  const close = (end: number) => (area += `L${x(end)},${y(0)}L${x(segStart)},${y(0)}Z`);
  values.forEach((v, i) => {
    if (v == null) {
      if (segStart >= 0) close(i - 1);
      segStart = -1;
      return;
    }
    const pt = `${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    if (segStart < 0) {
      segStart = i;
      line += `M${pt}`;
      area += `M${x(i).toFixed(1)},${y(0)}L${pt}`;
    } else {
      line += `L${pt}`;
      area += `L${pt}`;
    }
    lastI = i;
  });
  if (segStart >= 0) close(lastI);

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const labelEvery = Math.ceil(n / Math.max(2, Math.floor(iw / 72)));
  const bandStart = window ? series.findIndex((d) => d.date >= window[0]) : -1;
  const bandX = bandStart > 0 ? x(bandStart) - step / 2 : null;

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const r = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    onHover(Math.max(0, Math.min(n - 1, Math.round(((px - M.l) / iw) * (n - 1)))));
  }

  const hv = hover != null ? values[hover] : null;

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title} by day`}>
        {bandX != null && (
          <>
            <rect className="band" x={bandX} y={M.t} width={W - M.r - bandX} height={ih} rx={4} />
            <text className="band-label" x={W - M.r - 6} y={M.t + 13} textAnchor="end">
              this week
            </text>
          </>
        )}
        <g className="grid">
          {ticks.map((t) => (
            <line key={t} x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} />
          ))}
        </g>
        <g className="axis">
          {ticks.map((t) => (
            <text key={t} x={M.l - 8} y={y(t) + 4} textAnchor="end">
              {axisFormat(t)}
            </text>
          ))}
          {series.map((d, i) =>
            i % labelEvery === 0 || i === n - 1 ? (
              <text key={d.date} x={x(i)} y={H - 5} textAnchor="middle">
                {day(d.date)}
              </text>
            ) : null
          )}
        </g>
        <path className="area" d={area} />
        <path className="line" d={line} />
        {markers.map((mk) => {
          const i = series.findIndex((d) => d.date === mk.date);
          if (i < 0) return null;
          const mx = x(i);
          const end = mx > M.l + iw * 0.6;
          return (
            <g key={mk.label}>
              <line className="marker" x1={mx} x2={mx} y1={M.t - 4} y2={M.t + ih} />
              <text className="marker-label" x={mx + (end ? -5 : 5)} y={M.t + 2} textAnchor={end ? 'end' : 'start'}>
                {mk.label}
              </text>
            </g>
          );
        })}
        {lastI >= 0 && <circle className="end-dot" cx={x(lastI)} cy={y(values[lastI]!)} r={3.5} />}
        {hover != null && (
          <>
            <line className="cross" x1={x(hover)} x2={x(hover)} y1={M.t} y2={M.t + ih} />
            {hv != null && <circle className="dot" cx={x(hover)} cy={y(hv)} r={5} />}
          </>
        )}
        <rect
          x={M.l - step / 2}
          y={0}
          width={iw + step}
          height={H}
          fill="transparent"
          onPointerMove={onMove}
          onPointerLeave={() => onHover(null)}
        />
      </svg>
      {hover != null && (
        <div
          className="tooltip"
          role="status"
          style={{ left: `${(x(hover) / W) * 100}%`, transform: x(hover) > W * 0.7 ? 'translateX(-110%)' : 'translateX(10%)' }}
        >
          <div className="t-date">{day(series[hover].date)}</div>
          <strong>{hv == null ? 'not reported' : valueFormat(hv)}</strong>
        </div>
      )}
    </>
  );
}
