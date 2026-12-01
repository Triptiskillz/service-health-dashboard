'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { day, groupAttention, pct } from '@/lib/format';
import type { Meta, Summary } from '@/lib/types';
import { DataFixes } from './DataFixes';
import { Filters, type FilterValues } from './Filters';
import { MetricTiles } from './MetricTiles';
import { ProblemCards } from './ProblemCards';
import { ServiceTable } from './ServiceTable';
import { StatusBanner } from './StatusBanner';
import { TrendChart } from './TrendChart';

interface Props {
  summary: Summary;
  meta: Meta;
  filterError: string | null;
}

/**
 * Filters live in the URL. Changing one replaces the URL inside a transition, so the
 * server re-renders with new data while the current view stays on screen (dimmed).
 */
export function Dashboard({ summary, meta, filterError }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState('');

  const serverFilters: FilterValues = {
    service: summary.filters.service ?? '',
    from: summary.filters.from ?? '',
    to: summary.filters.to ?? '',
  };
  // Show the user's choice immediately; it settles to the server's value when the render lands.
  const [filters, setOptimisticFilters] = useOptimistic(serverFilters);

  function applyFilters(next: FilterValues) {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
    startTransition(() => {
      setOptimisticFilters(next);
      router.replace(q.size ? `${pathname}?${q}` : pathname, { scroll: false });
    });
  }

  function focusService(service: string) {
    applyFilters({ ...filters, service });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const flatBand = meta.config.flatBand;
  const alerts = groupAttention(summary.attention);
  const selected = summary.filters.service;
  const scope = selected ?? 'All services combined';
  const markers = alerts
    .filter((g) => g.since && (!selected || g.service === selected))
    .map((g) => ({ date: g.since!, label: selected ? `worse from ${day(g.since!)}` : `${g.service} worse from ${day(g.since!)}` }));
  const currentWeek = summary.headline?.window.current ?? null;

  return (
    <>
      <header className="top">
        <div className="top-inner">
          <div className="brand">
            <span className="logo" aria-hidden="true">
              <svg viewBox="0 0 32 32">
                <path d="M6 18h5l3-8 4 13 3-7h5" />
              </svg>
            </span>
            <div>
              <h1>Service health</h1>
              <p className="sub">
                {summary.dataThrough
                  ? `Latest data ${day(summary.dataThrough)} · ${summary.period.days} days shown`
                  : 'No data in this range'}
              </p>
            </div>
          </div>
          <Filters
            services={meta.services}
            range={meta.range}
            values={filters}
            onChange={applyFilters}
            onReset={() => {
              setSearch('');
              applyFilters({ service: '', from: '', to: '' });
            }}
          />
        </div>
      </header>

      <main className={`page${isPending ? ' pending' : ''}`} aria-busy={isPending}>
        {filterError && (
          <p className="error" role="alert">
            Ignored the filters in the link: {filterError}. Showing all data.
          </p>
        )}

        <StatusBanner alerts={alerts} total={summary.services.length} window={currentWeek} />

        <section aria-labelledby="att-h">
          <div className="section-head">
            <h2 id="att-h">Problems today</h2>
            <p className="section-note">
              Compared with the week before. Flagged at +50% failures, +30% slower or +30% cost.
            </p>
          </div>
          <ProblemCards alerts={alerts} services={summary.services} selected={selected} onFocus={focusService} />
        </section>

        <section aria-labelledby="kpi-h">
          <div className="section-head">
            <h2 id="kpi-h">{scope} · this week</h2>
            <p className="section-note">
              Change shown against last week. Under {Math.round(flatBand * 100)}% counts as normal movement.
            </p>
          </div>
          <MetricTiles headline={summary.headline} daily={summary.daily} flatBand={flatBand} />
        </section>

        <section aria-labelledby="trend-h">
          <div className="section-head">
            <h2 id="trend-h">Day by day · {scope}</h2>
          </div>
          <div className="charts">
            <TrendChart
              title="Failed requests"
              unit="% of requests each day"
              series={summary.daily}
              metric="errorRate"
              axisFormat={(v) => pct(v, 2)}
              valueFormat={(v) => pct(v, 2)}
              window={currentWeek}
              markers={markers}
            />
            <TrendChart
              title="Speed (slowest 5%)"
              unit="milliseconds each day"
              series={summary.daily}
              metric="p95"
              axisFormat={(v) => Math.round(v).toLocaleString('en-US')}
              valueFormat={(v) => `${Math.round(v).toLocaleString('en-US')} ms`}
              window={currentWeek}
              markers={markers}
            />
          </div>
        </section>

        <section aria-labelledby="svc-h">
          <div className="section-head">
            <h2 id="svc-h">Service by service · this week</h2>
            <input
              type="search"
              className="search"
              placeholder="Search service or region"
              aria-label="Search services"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <ServiceTable
            services={summary.services}
            alerts={alerts}
            selected={selected}
            search={search}
            flatBand={flatBand}
            onSelect={(s) => focusService(s === selected ? '' : s)}
          />
          <p className="hint">Click a row (or press Enter) to see that service on its own.</p>
        </section>

        <DataFixes issues={meta.issues} stats={meta.stats} />
      </main>

      <footer className="foot">Data: service-usage.json · Up is worse for every metric on this page.</footer>
    </>
  );
}
