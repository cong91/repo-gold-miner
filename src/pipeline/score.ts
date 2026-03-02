import path from 'node:path';
import {
  COMMERCIAL_KEYWORDS,
  COMPETITION_HIGH_KEYWORDS,
  MARKET_KEYWORDS,
  MONETIZATION_KEYWORDS,
  TECH_FEASIBILITY_POSITIVE_KEYWORDS,
} from '../config/sources.js';
import { viabilityReportSchema } from '../domain/schemas.js';
import type {
  GitHubRepoInsight,
  HotRepoReport,
  ViabilityFactorScores,
  ViabilityRepoScore,
  ViabilityReport,
  ViabilityVerdict,
} from '../domain/types.js';
import { writeJson } from '../output/writer.js';
import { slugifyRepoName } from '../templates/slug.js';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function matchKeywords(text: string, keywords: readonly string[]): string[] {
  const bag = text.toLowerCase();
  return keywords.filter((keyword) => bag.includes(keyword));
}

function decideMonetizationModel(text: string, repoName: string): string {
  const bag = `${repoName} ${text}`.toLowerCase();
  if (bag.includes('api') || bag.includes('sdk')) return 'Usage-based API subscription';
  if (bag.includes('template') || bag.includes('boilerplate')) return 'One-time license + paid updates';
  if (bag.includes('analytics') || bag.includes('monitoring') || bag.includes('dashboard')) {
    return 'Tiered subscription (starter / growth / enterprise)';
  }
  if (bag.includes('community') || bag.includes('education')) return 'Freemium community + premium team workspace';
  return 'Freemium product-led subscription';
}

function buildReasons(
  repoScore: ViabilityRepoScore,
  insight: GitHubRepoInsight,
): string[] {
  const reasons = [
    `Commercial signal strength ${repoScore.factorScores.commercialPotential}/100 from README, topics, and descriptor analysis.`,
    `Market opportunity ${repoScore.factorScores.marketSize}/100 with user-base signal ${repoScore.factorScores.userBasePotential}/100.`,
    `Technical feasibility ${repoScore.factorScores.technicalFeasibility}/100 for a micro-SaaS adaptation.`,
  ];

  if (repoScore.signals.matchedMonetizationKeywords.length > 0) {
    reasons.push(`Clear monetization language detected: ${repoScore.signals.matchedMonetizationKeywords.join(', ')}.`);
  }

  if (repoScore.factorScores.competitionPressure < 45) {
    reasons.push('Competition is relatively manageable for a niche wedge.');
  } else if (repoScore.factorScores.competitionPressure > 70) {
    reasons.push('High competition pressure means strong differentiation is required.');
  }

  if (!repoScore.signals.hasReadme) {
    reasons.push('README signal is weak, so confidence is penalized.');
  } else if (insight.readmeText.length > 6000) {
    reasons.push('Long README suggests mature scope, documentation depth, and user demand.');
  }

  return reasons;
}

export function scoreRepo(
  repo: HotRepoReport['repos'][number],
  insight: GitHubRepoInsight,
): ViabilityRepoScore {
  const analysisText = [
    repo.fullName,
    repo.description,
    insight.description,
    repo.topics.join(' '),
    insight.topics.join(' '),
    insight.readmeText,
  ]
    .filter(Boolean)
    .join('\n');

  const commercialMatches = Array.from(new Set([
    ...repo.commercialKeywordsMatched,
    ...matchKeywords(analysisText, COMMERCIAL_KEYWORDS),
  ]));
  const marketMatches = matchKeywords(analysisText, MARKET_KEYWORDS);
  const monetizationMatches = matchKeywords(analysisText, MONETIZATION_KEYWORDS);
  const feasibilityMatches = matchKeywords(analysisText, TECH_FEASIBILITY_POSITIVE_KEYWORDS);
  const competitionMatches = matchKeywords(analysisText, COMPETITION_HIGH_KEYWORDS);

  const commercialPotential = clamp(
    repo.commercialHintsScore * 0.4 +
      commercialMatches.length * 12 +
      monetizationMatches.length * 6 +
      (insight.homepage ? 8 : 0) +
      (insight.hasIssues ? 4 : 0),
    0,
    100,
  );

  const monetizationClarity = clamp(
    monetizationMatches.length * 16 +
      commercialMatches.filter((item) => ['stripe', 'payment', 'billing', 'subscription'].includes(item)).length * 10 +
      (repo.language === 'TypeScript' || repo.language === 'JavaScript' ? 8 : 0),
    0,
    100,
  );

  const userBasePotential = clamp(
    Math.log10(insight.stars + 10) * 18 +
      Math.log10(insight.forks + 10) * 14 +
      Math.min(18, marketMatches.length * 3) +
      Math.min(10, Math.log10(repo.watchers + 10) * 3),
    0,
    100,
  );

  const marketSize = clamp(
    marketMatches.length * 7 +
      commercialMatches.length * 5 +
      (repo.hotScore * 0.25) +
      (repo.activityScore * 0.15),
    0,
    100,
  );

  const technicalFeasibility = clamp(
    45 +
      feasibilityMatches.length * 5 +
      (repo.language && ['TypeScript', 'JavaScript', 'Python'].includes(repo.language) ? 12 : 0) +
      (insight.sizeKb < 150000 ? 10 : 0) -
      Math.min(18, Math.log10(Math.max(1, insight.openIssues)) * 6),
    0,
    100,
  );

  const competitionPressure = clamp(
    competitionMatches.length * 10 +
      (repo.stars > 100000 ? 25 : repo.stars > 25000 ? 12 : 0) +
      (repo.topics.length > 10 ? 8 : 0),
    0,
    100,
  );

  const factorScores: ViabilityFactorScores = {
    commercialPotential: Number(commercialPotential.toFixed(2)),
    monetizationClarity: Number(monetizationClarity.toFixed(2)),
    userBasePotential: Number(userBasePotential.toFixed(2)),
    marketSize: Number(marketSize.toFixed(2)),
    technicalFeasibility: Number(technicalFeasibility.toFixed(2)),
    competitionPressure: Number(competitionPressure.toFixed(2)),
  };

  const rawScore =
    factorScores.commercialPotential * 0.24 +
    factorScores.monetizationClarity * 0.16 +
    factorScores.userBasePotential * 0.16 +
    factorScores.marketSize * 0.16 +
    factorScores.technicalFeasibility * 0.2 +
    (100 - factorScores.competitionPressure) * 0.08;

  const viabilityScore = Number(clamp(rawScore, 0, 100).toFixed(2));

  let verdict: ViabilityVerdict = 'SKIP';
  if (viabilityScore >= 75 && factorScores.commercialPotential >= 55 && factorScores.technicalFeasibility >= 55) {
    verdict = 'DO IT';
  } else if (viabilityScore >= 60) {
    verdict = 'MAYBE';
  }

  const confidence = Number(
    clamp(
      45 +
        (insight.readmeText.length > 0 ? 15 : -5) +
        Math.min(14, commercialMatches.length * 3) +
        Math.min(12, marketMatches.length * 2) +
        (repo.source === 'github-search' ? 8 : 0) +
        Math.min(10, Math.log10(repo.stars + 1) * 2.5),
      0,
      100,
    ).toFixed(2),
  );

  const suggestedMonetizationModel = decideMonetizationModel(analysisText, repo.fullName);

  const output: ViabilityRepoScore = {
    repo,
    viabilityScore,
    verdict,
    confidence,
    suggestedMonetizationModel,
    reasons: [],
    factorScores,
    signals: {
      hasReadme: insight.readmeText.length > 0,
      readmeLength: insight.readmeText.length,
      matchedCommercialKeywords: commercialMatches,
      matchedMarketKeywords: marketMatches,
      matchedMonetizationKeywords: monetizationMatches,
    },
  };

  output.reasons = buildReasons(output, insight);
  return output;
}

export function buildViabilityReport(input: {
  runId: string;
  mode: string;
  sourceReport: HotRepoReport;
  sourceReportPath: string;
  scoredRepos: ViabilityRepoScore[];
}): ViabilityReport {
  const repos = [...input.scoredRepos].sort((a, b) => {
    if (b.viabilityScore !== a.viabilityScore) return b.viabilityScore - a.viabilityScore;
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    return a.repo.rank - b.repo.rank;
  });

  const summary = {
    total: repos.length,
    doIt: repos.filter((item) => item.verdict === 'DO IT').length,
    maybe: repos.filter((item) => item.verdict === 'MAYBE').length,
    skip: repos.filter((item) => item.verdict === 'SKIP').length,
    notableCount: repos.filter((item) => item.viabilityScore >= 60).length,
    averageScore: Number(
      (repos.reduce((sum, item) => sum + item.viabilityScore, 0) / Math.max(1, repos.length)).toFixed(2),
    ),
    topDoIt: repos.filter((item) => item.verdict === 'DO IT').slice(0, 10).map((item) => item.repo.fullName),
  };

  const report: ViabilityReport = {
    runId: input.runId,
    generatedAt: new Date().toISOString(),
    sourceReportRunId: input.sourceReport.runId,
    sourceReportPath: input.sourceReportPath,
    mode: input.mode,
    repos,
    summary,
  };

  viabilityReportSchema.parse(report);
  return report;
}

export async function persistViabilityReport(report: ViabilityReport, outputDir: string): Promise<string> {
  const filePath = path.resolve(outputDir, 'viability-report.json');
  await writeJson(filePath, report);
  return filePath;
}

export function buildRepoBlueprintPath(outputDir: string, fullName: string): string {
  return path.resolve(outputDir, 'saas-blueprints', `${slugifyRepoName(fullName)}.md`);
}
