import type { NormalizedRepo } from '../domain/types.js';

function pickBetter(a: NormalizedRepo, b: NormalizedRepo): NormalizedRepo {
  if (a.sourcePriority !== b.sourcePriority) {
    return a.sourcePriority > b.sourcePriority ? a : b;
  }

  const richnessA = a.stars + a.forks + (a.description ? 5 : 0) + (a.language ? 3 : 0);
  const richnessB = b.stars + b.forks + (b.description ? 5 : 0) + (b.language ? 3 : 0);
  if (richnessA !== richnessB) return richnessA >= richnessB ? a : b;

  return new Date(a.collectedAt) >= new Date(b.collectedAt) ? a : b;
}

export function dedupeRepos(repos: NormalizedRepo[]): NormalizedRepo[] {
  const map = new Map<string, NormalizedRepo>();

  for (const repo of repos) {
    const existing = map.get(repo.repoKey);
    if (!existing) {
      map.set(repo.repoKey, repo);
      continue;
    }

    map.set(repo.repoKey, pickBetter(existing, repo));
  }

  return Array.from(map.values());
}
