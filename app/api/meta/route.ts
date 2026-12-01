import { buildMeta } from '@/lib/api';
import { getDataset } from '@/lib/data';

/**
 * GET /api/meta — services, date range, data-quality issues, thresholds.
 * Depends only on the bundled dataset, so Next.js prerenders it at build time.
 */
export async function GET() {
  return Response.json(buildMeta(getDataset()));
}
