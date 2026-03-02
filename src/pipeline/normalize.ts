import { SOURCE_PRIORITY } from '../config/sources.js';
import type { NormalizedRepo, RawRepoRecord } from '../domain/types.js';

function safeDate(value: string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function sanitizeText(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function parseNum(value: number | undefined): number {
  if (value === undefined || Number.isNaN(value)) return 0;
  return Math.max(0, Math.trunc(value));
}

export function normalizeRecords(records: RawRepoRecord[]): NormalizedRepo[] {
  return records
    .filter((r) => !!r.url && !!r.name)
    .map<NormalizedRepo>((r) => {
      const fullName = r.fullName ?? `${r.owner ?? 'unknown'}/${r.name}`;
      const [ownerRaw, nameRaw] = fullName.includes('/') ? fullName.split('/') : [r.owner ?? 'unknown', r.name];
      const owner = sanitizeText(ownerRaw).toLowerCase();
      const name = sanitizeText(nameRaw);
      const repoKey = `${owner}/${name.toLowerCase()}`;

      return {
        source: r.source,
        sourcePriority: SOURCE_PRIORITY[r.source],
        collectedAt: safeDate(r.collectedAt) ?? new Date().toISOString(),
        repoKey,
        url: r.url,
        name,
        owner,
        fullName: `${owner}/${name}`,
        description: sanitizeText(r.description),
        language: sanitizeText(r.language) || null,
        stars: parseNum(r.stars),
        forks: parseNum(r.forks),
        openIssues: parseNum(r.openIssues),
        watchers: parseNum(r.watchers),
        createdAt: safeDate(r.createdAt),
        pushedAt: safeDate(r.pushedAt),
        topics: (r.topics ?? []).map((x) => sanitizeText(x).toLowerCase()).filter(Boolean),
        license: sanitizeText(r.license) || null,
        defaultBranch: sanitizeText(r.defaultBranch) || null,
        archived: !!r.archived,
        sourceSignals: {
          ...(r.extra ?? {}),
          sourceId: r.id ?? null,
        },
      };
    });
}
