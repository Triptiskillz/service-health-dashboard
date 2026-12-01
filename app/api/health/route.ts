import { connection } from 'next/server';
import { getDataset } from '@/lib/data';

/** GET /api/health — liveness + dataset size. Always evaluated at request time. */
export async function GET() {
  await connection(); // a health check must never be a build-time snapshot
  const data = getDataset();
  return Response.json(
    { status: 'ok', rows: data.stats.outputRows, issues: data.issues.length },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
