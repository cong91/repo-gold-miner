import axios, { type AxiosInstance } from 'axios';
import { env } from '../config/env.js';
import type { GitHubRepoInsight, RankedRepo } from '../domain/types.js';
import { RateLimiter } from '../utils/rate-limit.js';
import { withRetry } from '../utils/retry.js';

interface GitHubRepoApiResponse {
  full_name: string;
  description: string | null;
  topics?: string[];
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  subscribers_count: number;
  size: number;
  homepage: string | null;
  has_issues: boolean;
  archived: boolean;
}

interface GitHubReadmeResponse {
  content?: string;
  encoding?: string;
}

function decodeBase64Utf8(input: string): string {
  return Buffer.from(input, 'base64').toString('utf8');
}

export class GitHubInsightService {
  private readonly client: AxiosInstance;
  private readonly limiter = new RateLimiter(750);
  private readonly readmeLimitChars = 24_000;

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

  async fetchInsight(repo: RankedRepo): Promise<GitHubRepoInsight> {
    const fallback: GitHubRepoInsight = {
      fullName: repo.fullName,
      description: repo.description,
      topics: repo.topics,
      readmeText: '',
      language: repo.language,
      stars: repo.stars,
      forks: repo.forks,
      openIssues: repo.openIssues,
      watchers: repo.watchers,
      sizeKb: 0,
      homepage: null,
      hasIssues: true,
      archived: repo.archived,
    };

    const [owner, name] = repo.fullName.split('/');
    if (!owner || !name) return fallback;

    try {
      await this.limiter.waitTurn();
      const repoResponse = await withRetry(
        async () =>
          this.client.get<GitHubRepoApiResponse>(`/repos/${owner}/${name}`, {
            headers: { Accept: 'application/vnd.github+json' },
          }),
        {
          retries: env.MAX_RETRIES,
          baseDelayMs: env.RETRY_BASE_MS,
          shouldRetry: (error) => {
            if (!axios.isAxiosError(error)) return true;
            const status = error.response?.status;
            return status === undefined || status >= 500 || status === 429;
          },
        },
      );

      const readmeText = await this.fetchReadme(owner, name);

      return {
        fullName: repoResponse.data.full_name,
        description: repoResponse.data.description ?? repo.description,
        topics: repoResponse.data.topics ?? repo.topics,
        readmeText,
        language: repoResponse.data.language,
        stars: repoResponse.data.stargazers_count,
        forks: repoResponse.data.forks_count,
        openIssues: repoResponse.data.open_issues_count,
        watchers: repoResponse.data.subscribers_count || repo.watchers,
        sizeKb: repoResponse.data.size,
        homepage: repoResponse.data.homepage,
        hasIssues: repoResponse.data.has_issues,
        archived: repoResponse.data.archived,
      };
    } catch {
      return fallback;
    }
  }

  private async fetchReadme(owner: string, name: string): Promise<string> {
    try {
      await this.limiter.waitTurn();
      const response = await withRetry(
        async () =>
          this.client.get<GitHubReadmeResponse>(`/repos/${owner}/${name}/readme`, {
            headers: { Accept: 'application/vnd.github.raw+json' },
          }),
        {
          retries: Math.max(1, env.MAX_RETRIES - 1),
          baseDelayMs: env.RETRY_BASE_MS,
          shouldRetry: (error) => {
            if (!axios.isAxiosError(error)) return true;
            const status = error.response?.status;
            if (status === 404) return false;
            return status === undefined || status >= 500 || status === 429;
          },
        },
      );

      const payload: unknown = response.data;

      if (typeof payload === 'string') {
        return payload.slice(0, this.readmeLimitChars);
      }

      if (payload && typeof payload === 'object') {
        const readme = payload as GitHubReadmeResponse;
        if (readme.encoding === 'base64' && readme.content) {
          return decodeBase64Utf8(readme.content).slice(0, this.readmeLimitChars);
        }
      }

      return '';
    } catch {
      return '';
    }
  }
}
