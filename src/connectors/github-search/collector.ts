import axios, { type AxiosInstance } from 'axios';
import { env } from '../../config/env.js';
import type { Collector, CollectorContext, RawRepoRecord } from '../../domain/types.js';
import { withRetry } from '../../utils/retry.js';
import { RateLimiter } from '../../utils/rate-limit.js';
import { logger } from '../../utils/logger.js';

interface GitHubSearchItem {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  watchers_count: number;
  created_at: string;
  pushed_at: string;
  topics?: string[];
  license?: { spdx_id?: string | null; name?: string | null } | null;
  default_branch: string;
  archived: boolean;
  owner?: { login?: string };
}

interface SearchResponse {
  total_count: number;
  items: GitHubSearchItem[];
}

export class GitHubSearchCollector implements Collector {
  readonly source = 'github-search' as const;

  private readonly client: AxiosInstance;
  private readonly limiter = new RateLimiter(600);

  constructor() {
    this.client = axios.create({
      baseURL: 'https://api.github.com',
      timeout: env.HTTP_TIMEOUT_MS,
      headers: {
        Accept: 'application/vnd.github+json',
        ...(env.GITHUB_TOKEN ? { Authorization: `Bearer ${env.GITHUB_TOKEN}` } : {}),
      },
    });
  }

  async collect(context: CollectorContext): Promise<RawRepoRecord[]> {
    const createdDate = new Date(context.now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const pushedDate = new Date(context.now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const queries = [
      `is:public archived:false created:>=${createdDate} stars:>5`,
      `is:public archived:false pushed:>=${pushedDate} stars:>20`,
    ];

    if (context.language) {
      queries[0] += ` language:${context.language}`;
      queries[1] += ` language:${context.language}`;
    }

    const perQuery = Math.max(10, Math.ceil(context.limit / queries.length));
    const all: RawRepoRecord[] = [];

    for (const q of queries) {
      await this.limiter.waitTurn();
      const response = await withRetry(
        async () =>
          this.client.get<SearchResponse>('/search/repositories', {
            params: {
              q,
              sort: 'stars',
              order: 'desc',
              per_page: perQuery,
              page: 1,
            },
          }),
        {
          retries: env.MAX_RETRIES,
          baseDelayMs: env.RETRY_BASE_MS,
          shouldRetry: (error) => {
            const status = axios.isAxiosError(error) ? error.response?.status : undefined;
            return status === undefined || status >= 500 || status === 429;
          },
        },
      );

      const rows = response.data.items.map<RawRepoRecord>((item) => ({
        source: this.source,
        collectedAt: context.now.toISOString(),
        id: item.id,
        name: item.name,
        owner: item.owner?.login,
        fullName: item.full_name,
        url: item.html_url,
        description: item.description ?? undefined,
        language: item.language ?? undefined,
        stars: item.stargazers_count,
        forks: item.forks_count,
        openIssues: item.open_issues_count,
        watchers: item.watchers_count,
        createdAt: item.created_at,
        pushedAt: item.pushed_at,
        topics: item.topics ?? [],
        license: item.license?.spdx_id ?? item.license?.name ?? undefined,
        defaultBranch: item.default_branch,
        archived: item.archived,
        extra: {
          query: q,
          githubId: item.id,
        },
      }));

      all.push(...rows);
    }

    logger.info('GitHubSearchCollector done', { count: all.length });
    return all.slice(0, context.limit * 2);
  }
}
