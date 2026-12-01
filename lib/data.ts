import raw from '@/data/service-usage.json';
import { cleanRecords } from './clean';
import type { CleanResult } from './types';

/**
 * The dataset ships with the app, so it is imported at build time (bundled, no runtime
 * file access) and cleaned once per server process. A malformed file fails the build
 * instead of breaking the live page.
 */
const dataset: CleanResult = cleanRecords(raw);

export function getDataset(): CleanResult {
  return dataset;
}
