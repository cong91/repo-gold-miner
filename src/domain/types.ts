export type SourceName =
  | 'github-search'
  | 'github-trending'
  | 'world-monitor'
  | 'trust-mmr';

export interface CollectorContext {
  now: Date;
  limit: number;
  language?: string;
}

export interface RawRepoRecord {
  source: SourceName;
  collectedAt: string;
  id?: number | string;
  name: string;
  owner?: string;
  fullName?: string;
  url: string;
  description?: string;
  language?: string;
  stars?: number;
  forks?: number;
  openIssues?: number;
  watchers?: number;
  createdAt?: string;
  pushedAt?: string;
  topics?: string[];
  license?: string;
  defaultBranch?: string;
  archived?: boolean;
  extra?: Record<string, unknown>;
}

export interface NormalizedRepo {
  source: SourceName;
  sourcePriority: number;
  collectedAt: string;
  repoKey: string;
  url: string;
  name: string;
  owner: string;
  fullName: string;
  description: string;
  language: string | null;
  stars: number;
  forks: number;
  openIssues: number;
  watchers: number;
  createdAt: string | null;
  pushedAt: string | null;
  topics: string[];
  license: string | null;
  defaultBranch: string | null;
  archived: boolean;
  sourceSignals: Record<string, unknown>;
}

export interface RepoFeatures extends NormalizedRepo {
  recencyScore: number;
  starGrowth24h: number;
  forkGrowth7d: number;
  activityScore: number;
  commercialHintsScore: number;
  commercialKeywordsMatched: string[];
}

export interface RankedRepo extends RepoFeatures {
  hotScore: number;
  confidence: number;
  rank: number;
}

export interface PipelineStats {
  runId: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  sourceCounts: Record<SourceName, number>;
  collectedCount: number;
  normalizedCount: number;
  dedupedCount: number;
  rankedCount: number;
}

export interface HotRepoReport {
  runId: string;
  generatedAt: string;
  mode: string;
  limit: number;
  repos: RankedRepo[];
  stats: PipelineStats;
}

export interface GitHubRepoInsight {
  fullName: string;
  description: string;
  topics: string[];
  readmeText: string;
  language: string | null;
  stars: number;
  forks: number;
  openIssues: number;
  watchers: number;
  sizeKb: number;
  homepage: string | null;
  hasIssues: boolean;
  archived: boolean;
}

export type ViabilityVerdict = 'DO IT' | 'MAYBE' | 'SKIP';

export interface ViabilityFactorScores {
  commercialPotential: number;
  monetizationClarity: number;
  userBasePotential: number;
  marketSize: number;
  technicalFeasibility: number;
  competitionPressure: number;
}

export interface ViabilityRepoScore {
  repo: RankedRepo;
  viabilityScore: number;
  verdict: ViabilityVerdict;
  confidence: number;
  suggestedMonetizationModel: string;
  reasons: string[];
  factorScores: ViabilityFactorScores;
  signals: {
    hasReadme: boolean;
    readmeLength: number;
    matchedCommercialKeywords: string[];
    matchedMarketKeywords: string[];
    matchedMonetizationKeywords: string[];
  };
}

export interface ViabilityReport {
  runId: string;
  generatedAt: string;
  sourceReportRunId: string;
  sourceReportPath: string;
  mode: string;
  repos: ViabilityRepoScore[];
  summary: {
    total: number;
    doIt: number;
    maybe: number;
    skip: number;
    notableCount: number;
    averageScore: number;
    topDoIt: string[];
  };
}

export interface BlueprintDoc {
  repoFullName: string;
  fileName: string;
  filePath: string;
  viabilityScore: number;
  verdict: ViabilityVerdict;
  pricingModel: string;
}

export interface BlueprintBundle {
  generatedAt: string;
  sourceViabilityRunId: string;
  blueprints: BlueprintDoc[];
  outputDir: string;
  masterReportPath: string;
}

export interface Collector {
  readonly source: SourceName;
  collect(context: CollectorContext): Promise<RawRepoRecord[]>;
}
