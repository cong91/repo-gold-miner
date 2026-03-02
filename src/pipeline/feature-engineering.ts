import { COMMERCIAL_KEYWORDS } from '../config/sources.js';
import type { NormalizedRepo, RepoFeatures } from '../domain/types.js';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function daysBetween(a: Date, b: Date): number {
  return Math.max(0, (a.getTime() - b.getTime()) / (24 * 60 * 60 * 1000));
}

function computeRecencyScore(repo: NormalizedRepo, now: Date): number {
  const fallbackDays = 90;
  const pushedDays = repo.pushedAt ? daysBetween(now, new Date(repo.pushedAt)) : fallbackDays;
  const createdDays = repo.createdAt ? daysBetween(now, new Date(repo.createdAt)) : fallbackDays;

  const pushedScore = clamp(100 - pushedDays * 3.2, 0, 100);
  const createdFreshness = clamp(100 - createdDays * 1.2, 0, 100);

  return Number((pushedScore * 0.7 + createdFreshness * 0.3).toFixed(2));
}

function detectCommercialHints(repo: NormalizedRepo): { score: number; matched: string[] } {
  const bag = `${repo.name} ${repo.description} ${repo.topics.join(' ')}`.toLowerCase();
  const matched = COMMERCIAL_KEYWORDS.filter((keyword) => bag.includes(keyword));
  const score = clamp(matched.length * 12.5, 0, 100);
  return { score, matched: [...matched] };
}

function getNumberSignal(repo: NormalizedRepo, key: string): number {
  const value = repo.sourceSignals[key];
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function engineerFeatures(repos: NormalizedRepo[], now: Date): RepoFeatures[] {
  return repos.map<RepoFeatures>((repo) => {
    const starsToday = getNumberSignal(repo, 'starsToday') || getNumberSignal(repo, 'currentPeriodStars');

    const starGrowth24h = Number(
      Math.max(starsToday, Math.sqrt(repo.stars + 1) * 0.8).toFixed(2),
    );

    const forkGrowth7d = Number(
      Math.max(repo.forks * 0.04, Math.sqrt(repo.forks + 1) * 0.6).toFixed(2),
    );

    const recencyScore = computeRecencyScore(repo, now);
    const activityScore = Number(
      clamp(Math.log10(repo.stars + repo.forks + 10) * 28 + recencyScore * 0.35, 0, 100).toFixed(2),
    );

    const { score: commercialHintsScore, matched: commercialKeywordsMatched } = detectCommercialHints(repo);

    return {
      ...repo,
      recencyScore,
      starGrowth24h,
      forkGrowth7d,
      activityScore,
      commercialHintsScore,
      commercialKeywordsMatched,
    };
  });
}
