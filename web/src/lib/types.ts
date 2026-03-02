export type Verdict = "DO IT" | "MAYBE" | "SKIP";

export interface HotRepo {
  repoKey: string;
  fullName: string;
  name: string;
  owner: string;
  url: string;
  description: string;
  language: string | null;
  stars: number;
  forks: number;
  openIssues: number;
  createdAt: string;
  pushedAt: string;
  topics: string[];
  commercialKeywordsMatched?: string[];
  starGrowth24h: number;
  forkGrowth7d: number;
  hotScore: number;
  confidence: number;
  rank: number;
}

export interface HotReport {
  runId: string;
  generatedAt: string;
  mode: string;
  repos: HotRepo[];
  stats?: {
    rankedCount?: number;
  } & Record<string, unknown>;
}

export interface ViabilityRepoEntry {
  repo: HotRepo;
  viabilityScore: number;
  verdict: Verdict;
  confidence: number;
  suggestedMonetizationModel: string;
  reasons: string[];
  factorScores: Record<string, number>;
  signals: Record<string, unknown>;
}

export interface ViabilityReport {
  runId: string;
  generatedAt: string;
  sourceReportRunId: string;
  mode: string;
  repos: ViabilityRepoEntry[];
  summary?: {
    total: number;
    doIt: number;
    maybe: number;
    skip: number;
    averageScore: number;
  };
}

export interface RepoMerged extends HotRepo {
  viabilityScore?: number;
  verdict?: Verdict;
  viabilityConfidence?: number;
  suggestedMonetizationModel?: string;
  reasons?: string[];
  factorScores?: Record<string, number>;
  signals?: Record<string, unknown>;
}

export interface BlueprintItem {
  slug: string;
  filename: string;
  title: string;
  path: string;
  content: string;
  repoKeyGuess?: string;
  verdict?: Verdict;
  suggestedPricing?: string;
  techStack?: string[];
}

export interface DashboardStats {
  scannedRepos: number;
  doIt: number;
  maybe: number;
  skip: number;
  lastScanTime: string | null;
}


export type EvaluationJobStatus = "queued" | "running" | "completed" | "failed";

export interface EvaluationResultView {
  repoFullName: string;
  repoUrl: string;
  viabilityScore: number;
  verdict: Verdict;
  confidence: number;
  suggestedMonetizationModel: string;
  factorScores: Record<string, number>;
  reasons: string[];
  signals: Record<string, unknown>;
  rankedRepo: Record<string, unknown>;
}

export interface EvaluationJobView {
  id: string;
  repoUrl: string;
  repoFullName: string | null;
  status: EvaluationJobStatus;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  result: EvaluationResultView | null;
}
