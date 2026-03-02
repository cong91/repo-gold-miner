import axios, { type AxiosInstance } from 'axios';
import { env } from '../../config/env.js';
import type { Collector, CollectorContext, RawRepoRecord } from '../../domain/types.js';
import { withRetry } from '../../utils/retry.js';
import { logger } from '../../utils/logger.js';

interface TrendingApiItem {
  author?: string;
  name?: string;
  url?: string;
  description?: string;
  language?: string;
  stars?: number;
  forks?: number;
  currentPeriodStars?: number;
}

export class GitHubTrendingCollector implements Collector {
  readonly source = 'github-trending' as const;

  private readonly client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      timeout: env.HTTP_TIMEOUT_MS,
      headers: {
        'User-Agent': 'repo-gold-miner/0.1',
      },
    });
  }

  async collect(context: CollectorContext): Promise<RawRepoRecord[]> {
    const collectedAt = context.now.toISOString();
    const apiRows = await this.tryCommunityApi(collectedAt, context.limit);
    if (apiRows.length > 0) {
      logger.info('GitHubTrendingCollector using community API', { count: apiRows.length });
      return apiRows;
    }

    const scrapedRows = await this.scrapeTrendingPage(collectedAt, context.limit, context.language);
    logger.info('GitHubTrendingCollector using HTML scrape fallback', { count: scrapedRows.length });
    return scrapedRows;
  }

  private async tryCommunityApi(collectedAt: string, limit: number): Promise<RawRepoRecord[]> {
    try {
      const response = await withRetry(
        async () =>
          this.client.get<TrendingApiItem[]>(env.GITHUB_TRENDING_API_URL, {
            params: { since: 'daily' },
          }),
        {
          retries: 1,
          baseDelayMs: 300,
          shouldRetry: (error) => {
            const status = axios.isAxiosError(error) ? error.response?.status : undefined;
            return status === undefined || status >= 500 || status === 429;
          },
        },
      );

      const rows = response.data
        .filter((item) => item.author && item.name && item.url)
        .slice(0, limit)
        .map<RawRepoRecord>((item) => ({
          source: this.source,
          collectedAt,
          name: item.name as string,
          owner: item.author as string,
          fullName: `${item.author}/${item.name}`,
          url: item.url as string,
          description: item.description ?? undefined,
          language: item.language ?? undefined,
          stars: item.stars ?? 0,
          forks: item.forks ?? 0,
          extra: {
            currentPeriodStars: item.currentPeriodStars ?? 0,
          },
        }));

      return rows;
    } catch (error) {
      logger.warn('Trending API failed, fallback to scrape', {
        error: error instanceof Error ? error.message : String(error),
      });
      return [];
    }
  }

  private async scrapeTrendingPage(collectedAt: string, limit: number, language?: string): Promise<RawRepoRecord[]> {
    const langPath = language ? `/${encodeURIComponent(language)}` : '';
    const url = `https://github.com/trending${langPath}?since=daily`;

    const html = await withRetry(
      async () => (await this.client.get<string>(url, { responseType: 'text' })).data,
      {
        retries: env.MAX_RETRIES,
        baseDelayMs: env.RETRY_BASE_MS,
        shouldRetry: (error) => {
          const status = axios.isAxiosError(error) ? error.response?.status : undefined;
          return status === undefined || status >= 500 || status === 429;
        },
      },
    );

    const blocks = html.split('<article class="Box-row">').slice(1);
    const rows: RawRepoRecord[] = [];

    for (const block of blocks) {
      const hrefMatch = block.match(/href="\/(.*?)"/);
      if (!hrefMatch) continue;
      const fullName = hrefMatch[1].trim();
      if (!fullName.includes('/')) continue;
      const [owner, name] = fullName.split('/');

      const descMatch = block.match(/<p[^>]*>([\s\S]*?)<\/p>/);
      const langMatch = block.match(/itemprop="programmingLanguage">([^<]+)</);
      const starsMatch = block.match(/href="\/(.*?)\/stargazers"[\s\S]*?<span[^>]*>([\d,]+)</);
      const forksMatch = block.match(/href="\/(.*?)\/forks"[\s\S]*?<span[^>]*>([\d,]+)</);
      const todayStarsMatch = block.match(/([\d,]+)\s+stars?\s+today/);

      const normalizeText = (s: string): string =>
        s
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();

      const parseNum = (s?: string): number => {
        if (!s) return 0;
        return Number.parseInt(s.replace(/,/g, ''), 10) || 0;
      };

      rows.push({
        source: this.source,
        collectedAt,
        name: name.trim(),
        owner: owner.trim(),
        fullName,
        url: `https://github.com/${fullName}`,
        description: descMatch ? normalizeText(descMatch[1]) : undefined,
        language: langMatch?.[1]?.trim(),
        stars: parseNum(starsMatch?.[2]),
        forks: parseNum(forksMatch?.[2]),
        extra: {
          starsToday: parseNum(todayStarsMatch?.[1]),
          scraped: true,
        },
      });

      if (rows.length >= limit) break;
    }

    return rows;
  }
}
