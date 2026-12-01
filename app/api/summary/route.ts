import type { NextRequest } from 'next/server';
import { summaryResponse } from '@/lib/api';
import { getDataset } from '@/lib/data';

/** GET /api/summary?service=&from=&to= — headline, daily series, per-service table, alerts. */
export async function GET(request: NextRequest) {
  const result = summaryResponse(getDataset(), request.nextUrl.searchParams); // reading the request keeps this dynamic
  return Response.json(result.body, { status: result.status, headers: { 'Cache-Control': 'no-store' } });
}
