import { z } from 'zod';

export const rankedRepoSchema = z.object({
  source: z.enum(['github-search', 'github-trending', 'world-monitor', 'trust-mmr']),
  sourcePriority: z.number().int().min(0),
  collectedAt: z.string(),
  repoKey: z.string(),
  url: z.string().url(),
  name: z.string(),
  owner: z.string(),
  fullName: z.string(),
  description: z.string(),
  language: z.string().nullable(),
  stars: z.number().int().min(0),
  forks: z.number().int().min(0),
  openIssues: z.number().int().min(0),
  watchers: z.number().int().min(0),
  createdAt: z.string().nullable(),
  pushedAt: z.string().nullable(),
  topics: z.array(z.string()),
  license: z.string().nullable(),
  defaultBranch: z.string().nullable(),
  archived: z.boolean(),
  sourceSignals: z.record(z.unknown()),
  recencyScore: z.number().min(0).max(100),
  starGrowth24h: z.number().min(0),
  forkGrowth7d: z.number().min(0),
  activityScore: z.number().min(0).max(100),
  commercialHintsScore: z.number().min(0).max(100),
  commercialKeywordsMatched: z.array(z.string()),
  hotScore: z.number().min(0).max(100),
  confidence: z.number().min(0).max(100),
  rank: z.number().int().min(1),
});

export const reportSchema = z.object({
  runId: z.string(),
  generatedAt: z.string(),
  mode: z.string(),
  limit: z.number().int().positive(),
  repos: z.array(rankedRepoSchema),
  stats: z.object({
    runId: z.string(),
    startedAt: z.string(),
    finishedAt: z.string(),
    durationMs: z.number().int().nonnegative(),
    sourceCounts: z.object({
      'github-search': z.number().int().nonnegative(),
      'github-trending': z.number().int().nonnegative(),
      'world-monitor': z.number().int().nonnegative(),
      'trust-mmr': z.number().int().nonnegative(),
    }),
    collectedCount: z.number().int().nonnegative(),
    normalizedCount: z.number().int().nonnegative(),
    dedupedCount: z.number().int().nonnegative(),
    rankedCount: z.number().int().nonnegative(),
  }),
});

const viabilityVerdictSchema = z.enum(['DO IT', 'MAYBE', 'SKIP']);

export const viabilityRepoScoreSchema = z.object({
  repo: rankedRepoSchema,
  viabilityScore: z.number().min(0).max(100),
  verdict: viabilityVerdictSchema,
  confidence: z.number().min(0).max(100),
  suggestedMonetizationModel: z.string(),
  reasons: z.array(z.string()).min(1),
  factorScores: z.object({
    commercialPotential: z.number().min(0).max(100),
    monetizationClarity: z.number().min(0).max(100),
    userBasePotential: z.number().min(0).max(100),
    marketSize: z.number().min(0).max(100),
    technicalFeasibility: z.number().min(0).max(100),
    competitionPressure: z.number().min(0).max(100),
  }),
  signals: z.object({
    hasReadme: z.boolean(),
    readmeLength: z.number().int().nonnegative(),
    matchedCommercialKeywords: z.array(z.string()),
    matchedMarketKeywords: z.array(z.string()),
    matchedMonetizationKeywords: z.array(z.string()),
  }),
});

export const viabilityReportSchema = z.object({
  runId: z.string(),
  generatedAt: z.string(),
  sourceReportRunId: z.string(),
  sourceReportPath: z.string(),
  mode: z.string(),
  repos: z.array(viabilityRepoScoreSchema),
  summary: z.object({
    total: z.number().int().nonnegative(),
    doIt: z.number().int().nonnegative(),
    maybe: z.number().int().nonnegative(),
    skip: z.number().int().nonnegative(),
    notableCount: z.number().int().nonnegative(),
    averageScore: z.number().min(0).max(100),
    topDoIt: z.array(z.string()),
  }),
});

export type ReportSchema = z.infer<typeof reportSchema>;
export type ViabilityReportSchema = z.infer<typeof viabilityReportSchema>;
