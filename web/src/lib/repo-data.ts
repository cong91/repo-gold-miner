import "server-only";

import { ensureTrendlabSchema, getDbPool } from "@/lib/db";
import { BlueprintItem, DashboardStats, HotReport, RepoMerged, ViabilityReport } from "./types";
import { repoKeyToSlug } from "./utils";

async function getDb() {
  await ensureTrendlabSchema();
  return getDbPool();
}

function mapHotRow(row: any) {
  const fullName = String(row.full_name);
  return {
    repoKey: fullName.toLowerCase(),
    fullName,
    name: row.name,
    owner: row.owner,
    url: row.url,
    description: row.description ?? "",
    language: row.language,
    stars: Number(row.stars ?? 0),
    forks: Number(row.forks ?? 0),
    openIssues: 0,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    pushedAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    topics: row.topics ?? [],
    commercialKeywordsMatched: row.commercial_hints ?? [],
    starGrowth24h: Number(row.star_growth_24h ?? 0),
    forkGrowth7d: Number(row.fork_growth_7d ?? 0),
    hotScore: Number(row.hot_score ?? 0),
    confidence: Number(row.confidence ?? 0),
    rank: Number(row.rank ?? 0),
  };
}

export async function getHotReport(): Promise<HotReport | null> {
  try {
    const db = await getDb();
    const runRes = await db.query(`
      SELECT *
      FROM scan_runs
      WHERE mode IN ('scan', 'full', 'all') AND repos_count > 0
      ORDER BY completed_at DESC NULLS LAST, created_at DESC
      LIMIT 1
    `);
    if (runRes.rowCount === 0) return null;

    const run = runRes.rows[0];
    const reposRes = await db.query(`SELECT * FROM repos WHERE scan_run_id = $1 ORDER BY rank ASC`, [run.id]);

    return {
      runId: run.run_id,
      generatedAt: run.completed_at ? new Date(run.completed_at).toISOString() : new Date().toISOString(),
      mode: run.mode,
      repos: reposRes.rows.map(mapHotRow),
      stats: {
        rankedCount: Number(run.repos_count ?? reposRes.rowCount ?? 0),
      },
    } as HotReport;
  } catch {
    return null;
  }
}

export async function getViabilityReport(): Promise<ViabilityReport | null> {
  try {
    const hot = await getHotReport();
    if (!hot) return null;

    const db = await getDb();
    const runRes = await db.query(`
      SELECT *
      FROM scan_runs
      WHERE mode IN ('score', 'full', 'all') AND scored_count > 0
      ORDER BY completed_at DESC NULLS LAST, created_at DESC
      LIMIT 1
    `);
    if (runRes.rowCount === 0) return null;

    const run = runRes.rows[0];
    const scoreRes = await db.query(
      `
      SELECT vs.*, r.full_name
      FROM viability_scores vs
      LEFT JOIN repos r ON r.id = vs.repo_id
      WHERE vs.scan_run_id = $1
      ORDER BY vs.id ASC
      `,
      [run.id],
    );

    const hotByName = new Map(hot.repos.map((r: any) => [r.fullName.toLowerCase(), r]));

    const repos = scoreRes.rows
      .map((row) => {
        const repo = hotByName.get(String(row.full_name ?? "").toLowerCase());
        if (!repo) return null;
        return {
          repo,
          viabilityScore: Number(row.viability_score ?? 0),
          verdict: row.verdict,
          confidence: 0,
          suggestedMonetizationModel: "",
          reasons: row.reasons ?? [],
          factorScores: {
            commercialPotential: Number(row.commercial_potential ?? 0),
            monetizationClarity: Number(row.monetization_clarity ?? 0),
            userBasePotential: Number(row.user_base_potential ?? 0),
            marketSize: Number(row.market_size ?? 0),
            technicalFeasibility: Number(row.technical_feasibility ?? 0),
            competitionPressure: Number(row.competition_pressure ?? 0),
          },
          signals: {},
        };
      })
      .filter(Boolean);

    const summary = {
      total: repos.length,
      doIt: repos.filter((x: any) => x.verdict === "DO IT").length,
      maybe: repos.filter((x: any) => x.verdict === "MAYBE").length,
      skip: repos.filter((x: any) => x.verdict === "SKIP").length,
      averageScore: Number((repos.reduce((s: number, x: any) => s + x.viabilityScore, 0) / Math.max(1, repos.length)).toFixed(2)),
    };

    return {
      runId: run.run_id,
      generatedAt: run.completed_at ? new Date(run.completed_at).toISOString() : new Date().toISOString(),
      sourceReportRunId: hot.runId,
      mode: run.mode,
      repos: repos as any,
      summary,
    } as ViabilityReport;
  } catch {
    return null;
  }
}

export async function getMasterReportMarkdown() {
  const hot = await getHotReport();
  const viability = await getViabilityReport();
  if (!hot || !viability) return "No report data available.";
  return `# TrendLab Master Report\n\n- Hot repos: ${hot.repos.length}\n- DO IT: ${viability.summary?.doIt ?? 0}\n- MAYBE: ${viability.summary?.maybe ?? 0}\n- SKIP: ${viability.summary?.skip ?? 0}`;
}

export async function getMergedRepos(): Promise<RepoMerged[]> {
  const [hot, viability] = await Promise.all([getHotReport(), getViabilityReport()]);
  if (!hot) return [];

  const viabilityMap = new Map((viability?.repos ?? []).map((item: any) => [item.repo.fullName.toLowerCase(), item]));

  return (hot.repos ?? []).map((repo: any) => {
    const v = viabilityMap.get(repo.fullName.toLowerCase());
    return {
      ...repo,
      viabilityScore: v?.viabilityScore,
      verdict: v?.verdict,
      viabilityConfidence: v?.confidence,
      suggestedMonetizationModel: v?.suggestedMonetizationModel,
      reasons: v?.reasons,
      factorScores: v?.factorScores,
      signals: v?.signals,
    };
  });
}

export async function getBlueprints(): Promise<BlueprintItem[]> {
  try {
    const db = await getDb();
    const runRes = await db.query(`
      SELECT *
      FROM scan_runs
      WHERE mode = 'blueprint' AND blueprint_count > 0
      ORDER BY completed_at DESC NULLS LAST, created_at DESC
      LIMIT 1
    `);
    if (runRes.rowCount === 0) return [];

    const runId = runRes.rows[0].id;
    const rows = await db.query(
      `
      SELECT b.*, r.full_name
      FROM blueprints b
      LEFT JOIN repos r ON r.id = b.repo_id
      WHERE b.scan_run_id = $1
      ORDER BY r.full_name ASC NULLS LAST
      `,
      [runId],
    );

    return rows.rows.map((row: any) => {
      const title = row.full_name || "Untitled";
      const slug = repoKeyToSlug(String(title).toLowerCase());
      return {
        slug,
        filename: `${slug}.md`,
        title,
        path: `db://blueprints/${row.id}`,
        content: row.content ?? "",
        repoKeyGuess: String(title).toLowerCase(),
        verdict: undefined,
        suggestedPricing: row.suggested_pricing,
        techStack: row.suggested_tech_stack ?? [],
      } as BlueprintItem;
    });
  } catch {
    return [];
  }
}

export async function getBlueprintBySlug(slug: string) {
  const items = await getBlueprints();
  return items.find((item) => item.slug === slug) ?? null;
}

function normalizeRepoIdentity(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export async function getRepoDetailByKey(repoKey: string) {
  const repos = await getMergedRepos();
  const target = repos.find((repo) => repo.repoKey === repoKey);
  if (!target) return null;

  const blueprints = await getBlueprints();
  const targetIdentity = normalizeRepoIdentity(repoKey);

  const blueprint =
    blueprints.find(
      (bp) =>
        normalizeRepoIdentity(bp.repoKeyGuess ?? "") === targetIdentity ||
        normalizeRepoIdentity(bp.title) === targetIdentity,
    ) ?? null;

  return { repo: target, blueprint };
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const [hot, viability] = await Promise.all([getHotReport(), getViabilityReport()]);
  const summary = viability?.summary;

  return {
    scannedRepos: hot?.repos?.length ?? 0,
    doIt: summary?.doIt ?? 0,
    maybe: summary?.maybe ?? 0,
    skip: summary?.skip ?? 0,
    lastScanTime: hot?.generatedAt ?? null,
  };
}

export async function runScanPipeline() {
  return {
    ok: true,
    command: "scan delegated to /api/scan process runner",
    stdout: "",
    stderr: "",
    executedAt: new Date().toISOString(),
  };
}
