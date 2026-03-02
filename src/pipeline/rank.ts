import type { RankedRepo, RepoFeatures } from '../domain/types.js';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function toScore(value: number, normalizer: number): number {
  if (normalizer <= 0) return 0;
  return clamp((value / normalizer) * 100, 0, 100);
}

export function rankRepos(repos: RepoFeatures[], limit: number): RankedRepo[] {
  const maxStars = Math.max(1, ...repos.map((r) => r.stars));
  const maxForks = Math.max(1, ...repos.map((r) => r.forks));
  const maxStarGrowth = Math.max(1, ...repos.map((r) => r.starGrowth24h));
  const maxForkGrowth = Math.max(1, ...repos.map((r) => r.forkGrowth7d));

  const scored = repos.map((repo) => {
    const starsNorm = toScore(repo.stars, maxStars);
    const forksNorm = toScore(repo.forks, maxForks);
    const starGrowthNorm = toScore(repo.starGrowth24h, maxStarGrowth);
    const forkGrowthNorm = toScore(repo.forkGrowth7d, maxForkGrowth);

    const hotScore = clamp(
      starsNorm * 0.24 +
        forksNorm * 0.14 +
        repo.recencyScore * 0.18 +
        starGrowthNorm * 0.16 +
        forkGrowthNorm * 0.08 +
        repo.activityScore * 0.12 +
        repo.commercialHintsScore * 0.08,
      0,
      100,
    );

    const confidence = clamp(
      35 +
        (repo.source === 'github-search' ? 20 : 0) +
        (repo.source === 'github-trending' ? 12 : 0) +
        (repo.pushedAt ? 8 : 0) +
        Math.min(15, repo.topics.length * 2) +
        Math.min(10, Math.log10(repo.stars + 1) * 4),
      0,
      100,
    );

    return {
      ...repo,
      hotScore: Number(hotScore.toFixed(2)),
      confidence: Number(confidence.toFixed(2)),
    };
  });

  return scored
    .sort((a, b) => {
      if (b.hotScore !== a.hotScore) return b.hotScore - a.hotScore;
      if (b.confidence !== a.confidence) return b.confidence - a.confidence;
      return b.stars - a.stars;
    })
    .slice(0, limit)
    .map<RankedRepo>((repo, index) => ({
      ...repo,
      rank: index + 1,
    }));
}
