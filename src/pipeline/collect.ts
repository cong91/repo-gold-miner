import type { Collector, CollectorContext, RawRepoRecord, SourceName } from '../domain/types.js';
import { logger } from '../utils/logger.js';

export interface CollectResult {
  records: RawRepoRecord[];
  sourceCounts: Record<SourceName, number>;
}

export async function collectAll(
  collectors: Collector[],
  context: CollectorContext,
): Promise<CollectResult> {
  const sourceCounts: Record<SourceName, number> = {
    'github-search': 0,
    'github-trending': 0,
    'world-monitor': 0,
    'trust-mmr': 0,
  };

  const tasks = collectors.map(async (collector) => {
    try {
      const rows = await collector.collect(context);
      sourceCounts[collector.source] = rows.length;
      return rows;
    } catch (error) {
      logger.error(`Collector ${collector.source} failed`, {
        error: error instanceof Error ? error.message : String(error),
      });
      sourceCounts[collector.source] = 0;
      return [] as RawRepoRecord[];
    }
  });

  const chunks = await Promise.all(tasks);
  const records = chunks.flat();
  return { records, sourceCounts };
}
