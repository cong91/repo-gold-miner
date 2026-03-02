import axios from 'axios';
import { env } from '../../config/env.js';
import type { Collector, CollectorContext, RawRepoRecord } from '../../domain/types.js';
import { logger } from '../../utils/logger.js';

interface WorldMonitorItem {
  repo?: string;
  url?: string;
  momentum_score?: number;
  category?: string;
}

export class WorldMonitorCollector implements Collector {
  readonly source = 'world-monitor' as const;

  async collect(context: CollectorContext): Promise<RawRepoRecord[]> {
    const collectedAt = context.now.toISOString();

    if (!env.WORLD_MONITOR_URL) {
      logger.info('WorldMonitorCollector skipped (WORLD_MONITOR_URL not configured)');
      return [];
    }

    try {
      const response = await axios.get<WorldMonitorItem[]>(env.WORLD_MONITOR_URL, {
        timeout: env.HTTP_TIMEOUT_MS,
      });

      return response.data.slice(0, context.limit).flatMap<RawRepoRecord>((item) => {
        if (!item.repo || !item.url || !item.repo.includes('/')) return [];
        const [owner, name] = item.repo.split('/');
        return [
          {
            source: this.source,
            collectedAt,
            name,
            owner,
            fullName: item.repo,
            url: item.url,
            extra: {
              momentumScore: item.momentum_score ?? null,
              category: item.category ?? null,
            },
          },
        ];
      });
    } catch (error) {
      logger.warn('WorldMonitorCollector failed', {
        error: error instanceof Error ? error.message : String(error),
      });
      return [];
    }
  }
}
