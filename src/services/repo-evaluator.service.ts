import axios, { type AxiosInstance } from 'axios';
import { env } from '../config/env.js';
import type { RawRepoRecord, RankedRepo } from '../domain/types.js';
import { engineerFeatures } from '../pipeline/feature-engineering.js';
import { normalizeRecords } from '../pipeline/normalize.js';
import { rankRepos } from '../pipeline/rank.js';
import { scoreRepo } from '../pipeline/score.js';
import { GitHubInsightService } from './github-insight.service.js';
import { parseGitHubRepoUrl } from './github-url-parser.service.js';

interface GitHubRepoApiResponse {
  full_name: string;
  name: string;
  owner: { login: string };
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  subscribers_count: number;
  created_at: string;
  pushed_at: string;
  topics?: string[];
  license?: { spdx_id?: string | null } | null;
  default_branch?: string;
  archived?: boolean;
}

export interface RepoEvaluationResult {
  repoUrl: string;
  repoFullName: string;
  rankedRepo: RankedRepo;
  viability: ReturnType<typeof scoreRepo>;
}

export class RepoEvaluatorService {
  private readonly client: AxiosInstance;
  private readonly insightService = new GitHubInsightService();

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

  async evaluateRepoUrl(repoUrl: string): Promise<RepoEvaluationResult> {
    const parsed = parseGitHubRepoUrl(repoUrl);

    const response = await this.client.get<GitHubRepoApiResponse>(`/repos/${parsed.owner}/${parsed.repo}`);
    const repo = response.data;

    const rawRecord: RawRepoRecord = {
      source: 'github-search',
      collectedAt: new Date().toISOString(),
      id: repo.full_name,
      name: repo.name,
      owner: repo.owner.login,
      fullName: repo.full_name,
      url: repo.html_url,
      description: repo.description ?? '',
      language: repo.language ?? undefined,
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      openIssues: repo.open_issues_count,
      watchers: repo.subscribers_count,
      createdAt: repo.created_at,
      pushedAt: repo.pushed_at,
      topics: repo.topics ?? [],
      license: repo.license?.spdx_id ?? undefined,
      defaultBranch: repo.default_branch,
      archived: repo.archived ?? false,
      extra: {
        sourceId: repo.full_name,
      },
    };

    const normalized = normalizeRecords([rawRecord]);
    const featured = engineerFeatures(normalized, new Date());
    const ranked = rankRepos(featured, 1)[0];

    const insight = await this.insightService.fetchInsight(ranked);
    const viability = scoreRepo(ranked, insight);

    return {
      repoUrl: parsed.normalizedUrl,
      repoFullName: ranked.fullName,
      rankedRepo: ranked,
      viability,
    };
  }
}
