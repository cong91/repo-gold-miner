import axios from 'axios';
import { env } from '../../config/env.js';
import type { Collector, CollectorContext, RawRepoRecord } from '../../domain/types.js';
import { logger } from '../../utils/logger.js';

interface TrustMmrItem {
  full_name?: string;
  trust_score?: number;
  mrr_signal?: number;
}

export class TrustMmrConnector implements Collector {
  readonly source = 'trust-mmr' as const;

  async collect(context: CollectorContext): Promise<RawRepoRecord[]> {
    const collectedAt = context.now.toISOString();

    if (!env.TRUST_MMR_URL) {
      logger.info('TrustMmrConnector skipped (TRUST_MMR_URL not configured)');
      return [];
    }

    try {
      const response = await axios.get<TrustMmrItem[]>(env.TRUST_MMR_URL, {
        timeout: env.HTTP_TIMEOUT_MS,
      });

      return response.data.slice(0, context.limit).flatMap<RawRepoRecord>((item) => {
        if (!item.full_name || !item.full_name.includes('/')) return [];
        const [owner, name] = item.full_name.split('/');
        return [
          {
            source: this.source,
            collectedAt,
            name,
            owner,
            fullName: item.full_name,
            url: `https://github.com/${item.full_name}`,
            extra: {
              trustScore: item.trust_score ?? null,
              mrrSignal: item.mrr_signal ?? null,
            },
          },
        ];
      });
    } catch (error) {
      logger.warn('TrustMmrConnector failed', {
        error: error instanceof Error ? error.message : String(error),
      });
      return [];
    }
  }
}
