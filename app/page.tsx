import { Suspense } from 'react';
import { Dashboard } from '@/components/Dashboard';
import { DashboardSkeleton } from '@/components/DashboardSkeleton';
import { buildMeta, parseFilters } from '@/lib/api';
import { getDataset } from '@/lib/data';
import { summary } from '@/lib/metrics';

type SearchParams = Awaited<PageProps<'/'>['searchParams']>;

export default function Page({ searchParams }: PageProps<'/'>) {
  // The shell (and skeleton) is prerendered; the data-dependent part streams in per request,
  // because it reads the URL filters.
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardSection searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardSection({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const first = (k: string) => {
    const v = params[k];
    return Array.isArray(v) ? v[0] : v;
  };

  const data = getDataset();

  // Invalid filters from a hand-edited URL: show everything and say why, rather than a blank page.
  const parsed = parseFilters(data, first);
  const filters = parsed.ok ? parsed.filters : {};
  return (
    <Dashboard
      summary={summary(data.records, filters)}
      meta={buildMeta(data)}
      filterError={parsed.ok ? null : parsed.error}
    />
  );
}
