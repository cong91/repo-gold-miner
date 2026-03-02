import { Pool } from 'pg';
import { resolveDatabaseUrl } from '../config/env.js';
import type {
  BlueprintBundle,
  HotRepoReport,
  RankedRepo,
  ViabilityReport,
  ViabilityRepoScore,
} from '../domain/types.js';

let pool: Pool | null = null;

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: resolveDatabaseUrl() });
  }
  return pool;
}

export async function initTrendLabDb(): Promise<void> {
  const db = getPool();

  await db.query(`
    CREATE TABLE IF NOT EXISTS scan_runs (
      id SERIAL PRIMARY KEY,
      run_id VARCHAR(100) UNIQUE NOT NULL,
      mode VARCHAR(20),
      repos_count INT DEFAULT 0,
      scored_count INT DEFAULT 0,
      blueprint_count INT DEFAULT 0,
      started_at TIMESTAMP,
      completed_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS repos (
      id SERIAL PRIMARY KEY,
      scan_run_id INT REFERENCES scan_runs(id),
      full_name VARCHAR(255) NOT NULL,
      name VARCHAR(255),
      owner VARCHAR(255),
      url VARCHAR(500),
      description TEXT,
      stars INT DEFAULT 0,
      forks INT DEFAULT 0,
      star_growth_24h INT DEFAULT 0,
      fork_growth_7d INT DEFAULT 0,
      hot_score DECIMAL(5,2) DEFAULT 0,
      confidence DECIMAL(5,2) DEFAULT 0,
      rank INT,
      language VARCHAR(100),
      topics TEXT[],
      commercial_hints TEXT[],
      source_signals TEXT[],
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS viability_scores (
      id SERIAL PRIMARY KEY,
      repo_id INT REFERENCES repos(id),
      scan_run_id INT REFERENCES scan_runs(id),
      viability_score DECIMAL(5,2) DEFAULT 0,
      verdict VARCHAR(20),
      commercial_potential DECIMAL(5,2),
      monetization_clarity DECIMAL(5,2),
      user_base_potential DECIMAL(5,2),
      market_size DECIMAL(5,2),
      technical_feasibility DECIMAL(5,2),
      competition_pressure DECIMAL(5,2),
      reasons TEXT[],
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS blueprints (
      id SERIAL PRIMARY KEY,
      repo_id INT REFERENCES repos(id),
      scan_run_id INT REFERENCES scan_runs(id),
      content TEXT,
      suggested_pricing VARCHAR(100),
      suggested_tech_stack TEXT[],
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS evaluation_jobs (
      id UUID PRIMARY KEY,
      repo_url VARCHAR(500) NOT NULL,
      repo_full_name VARCHAR(255),
      status VARCHAR(20) NOT NULL,
      error TEXT,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW(),
      completed_at TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS evaluation_results (
      id SERIAL PRIMARY KEY,
      job_id UUID UNIQUE NOT NULL REFERENCES evaluation_jobs(id) ON DELETE CASCADE,
      repo_full_name VARCHAR(255) NOT NULL,
      repo_url VARCHAR(500) NOT NULL,
      viability_score DECIMAL(5,2) NOT NULL,
      verdict VARCHAR(20) NOT NULL,
      confidence DECIMAL(5,2) NOT NULL,
      suggested_monetization_model TEXT,
      factor_scores JSONB NOT NULL,
      reasons TEXT[] NOT NULL DEFAULT '{}',
      signals JSONB NOT NULL DEFAULT '{}',
      ranked_repo JSONB NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_scan_runs_run_id ON scan_runs(run_id);
    CREATE INDEX IF NOT EXISTS idx_repos_scan_run_id ON repos(scan_run_id);
    CREATE INDEX IF NOT EXISTS idx_viability_repo_id ON viability_scores(repo_id);
    CREATE INDEX IF NOT EXISTS idx_viability_scan_run_id ON viability_scores(scan_run_id);
    CREATE INDEX IF NOT EXISTS idx_blueprints_repo_id ON blueprints(repo_id);
    CREATE INDEX IF NOT EXISTS idx_blueprints_scan_run_id ON blueprints(scan_run_id);
    CREATE INDEX IF NOT EXISTS idx_evaluation_jobs_status ON evaluation_jobs(status);
    CREATE INDEX IF NOT EXISTS idx_evaluation_jobs_created_at ON evaluation_jobs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_evaluation_results_job_id ON evaluation_results(job_id);
  `);
}

async function getRunPkByRunId(runId: string): Promise<number | null> {
  const db = getPool();
  const run = await db.query(`SELECT id FROM scan_runs WHERE run_id = $1 LIMIT 1`, [runId]);
  return run.rowCount ? Number(run.rows[0].id) : null;
}

export async function saveHotReportToDb(report: HotRepoReport): Promise<void> {
  const db = getPool();

  const runInsert = await db.query(
    `INSERT INTO scan_runs (run_id, mode, repos_count, started_at, completed_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (run_id)
     DO UPDATE SET mode = EXCLUDED.mode, repos_count = EXCLUDED.repos_count, started_at = EXCLUDED.started_at, completed_at = EXCLUDED.completed_at
     RETURNING id`,
    [report.runId, report.mode, report.repos.length, report.stats.startedAt, report.generatedAt],
  );

  const scanRunId = Number(runInsert.rows[0].id);
  await db.query(`DELETE FROM repos WHERE scan_run_id = $1`, [scanRunId]);

  for (const repo of report.repos) {
    await db.query(
      `INSERT INTO repos (
        scan_run_id, full_name, name, owner, url, description,
        stars, forks, star_growth_24h, fork_growth_7d,
        hot_score, confidence, rank, language, topics, commercial_hints, source_signals
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17
      )`,
      [
        scanRunId,
        repo.fullName,
        repo.name,
        repo.owner,
        repo.url,
        repo.description,
        repo.stars,
        repo.forks,
        Math.round(repo.starGrowth24h ?? 0),
        Math.round(repo.forkGrowth7d ?? 0),
        repo.hotScore,
        repo.confidence,
        repo.rank,
        repo.language,
        repo.topics ?? [],
        repo.commercialKeywordsMatched ?? [],
        Object.entries(repo.sourceSignals ?? {}).map(([k, v]) => `${k}:${String(v)}`),
      ],
    );
  }
}

export async function saveViabilityReportToDb(report: ViabilityReport): Promise<void> {
  const db = getPool();

  const runInsert = await db.query(
    `INSERT INTO scan_runs (run_id, mode, scored_count, started_at, completed_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (run_id)
     DO UPDATE SET mode = EXCLUDED.mode, scored_count = EXCLUDED.scored_count, started_at = EXCLUDED.started_at, completed_at = EXCLUDED.completed_at
     RETURNING id`,
    [report.runId, report.mode, report.repos.length, report.generatedAt, report.generatedAt],
  );
  const scanRunId = Number(runInsert.rows[0].id);

  await db.query(`DELETE FROM viability_scores WHERE scan_run_id = $1`, [scanRunId]);

  const sourceRunPk = await getRunPkByRunId(report.sourceReportRunId);
  const repoRows = sourceRunPk
    ? await db.query(`SELECT id, full_name FROM repos WHERE scan_run_id = $1`, [sourceRunPk])
    : { rows: [] as Array<{ id: number; full_name: string }> };
  const repoIdByName = new Map<string, number>(
    repoRows.rows.map((r: any) => [String(r.full_name).toLowerCase(), Number(r.id)]),
  );

  for (const score of report.repos) {
    const repoId = repoIdByName.get(score.repo.fullName.toLowerCase()) ?? null;
    await db.query(
      `INSERT INTO viability_scores (
        repo_id, scan_run_id, viability_score, verdict,
        commercial_potential, monetization_clarity, user_base_potential,
        market_size, technical_feasibility, competition_pressure, reasons
      ) VALUES (
        $1, $2, $3, $4,
        $5, $6, $7,
        $8, $9, $10, $11
      )`,
      [
        repoId,
        scanRunId,
        score.viabilityScore,
        score.verdict,
        score.factorScores.commercialPotential,
        score.factorScores.monetizationClarity,
        score.factorScores.userBasePotential,
        score.factorScores.marketSize,
        score.factorScores.technicalFeasibility,
        score.factorScores.competitionPressure,
        score.reasons ?? [],
      ],
    );
  }
}

export async function saveBlueprintBundleToDb(bundle: BlueprintBundle, contentsByRepo: Record<string, string>): Promise<void> {
  const db = getPool();

  const runId = `blueprint_${bundle.sourceViabilityRunId}`;
  const runInsert = await db.query(
    `INSERT INTO scan_runs (run_id, mode, blueprint_count, started_at, completed_at)
     VALUES ($1, 'blueprint', $2, $3, $4)
     ON CONFLICT (run_id)
     DO UPDATE SET mode = EXCLUDED.mode, blueprint_count = EXCLUDED.blueprint_count, started_at = EXCLUDED.started_at, completed_at = EXCLUDED.completed_at
     RETURNING id`,
    [runId, bundle.blueprints.length, bundle.generatedAt, bundle.generatedAt],
  );

  const scanRunId = Number(runInsert.rows[0].id);
  await db.query(`DELETE FROM blueprints WHERE scan_run_id = $1`, [scanRunId]);

  const repoMapRes = await db.query(`
    SELECT r.id, r.full_name
    FROM repos r
    JOIN scan_runs s ON s.id = r.scan_run_id
    WHERE s.mode IN ('scan', 'full', 'all')
    ORDER BY s.completed_at DESC NULLS LAST
  `);
  const repoIdByName = new Map<string, number>();
  for (const row of repoMapRes.rows as Array<{ id: number; full_name: string }>) {
    const key = row.full_name.toLowerCase();
    if (!repoIdByName.has(key)) repoIdByName.set(key, Number(row.id));
  }

  for (const bp of bundle.blueprints) {
    const repoId = repoIdByName.get(bp.repoFullName.toLowerCase()) ?? null;
    await db.query(
      `INSERT INTO blueprints (repo_id, scan_run_id, content, suggested_pricing, suggested_tech_stack)
       VALUES ($1, $2, $3, $4, $5)`,
      [repoId, scanRunId, contentsByRepo[bp.repoFullName] ?? '', bp.pricingModel, []],
    );
  }
}

function mapRepoRowToRanked(row: any): RankedRepo {
  const sourceSignals = Object.fromEntries(
    ((row.source_signals ?? []) as string[]).map((item) => {
      const [k, ...rest] = String(item).split(':');
      return [k, rest.join(':') || true] as const;
    }),
  );

  return {
    source: 'github-search',
    sourcePriority: 1,
    collectedAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    repoKey: String(row.full_name).toLowerCase(),
    url: row.url,
    name: row.name,
    owner: row.owner,
    fullName: row.full_name,
    description: row.description ?? '',
    language: row.language,
    stars: Number(row.stars ?? 0),
    forks: Number(row.forks ?? 0),
    openIssues: 0,
    watchers: 0,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    pushedAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    topics: row.topics ?? [],
    license: null,
    defaultBranch: null,
    archived: false,
    sourceSignals,
    recencyScore: 0,
    starGrowth24h: Number(row.star_growth_24h ?? 0),
    forkGrowth7d: Number(row.fork_growth_7d ?? 0),
    activityScore: 0,
    commercialHintsScore: 0,
    commercialKeywordsMatched: row.commercial_hints ?? [],
    hotScore: Number(row.hot_score ?? 0),
    confidence: Number(row.confidence ?? 0),
    rank: Number(row.rank ?? 9999),
  };
}

export async function getLatestHotReportFromDb(): Promise<HotRepoReport | null> {
  const db = getPool();
  const runRes = await db.query(
    `SELECT * FROM scan_runs WHERE mode IN ('scan', 'full', 'all') ORDER BY completed_at DESC NULLS LAST, created_at DESC LIMIT 1`,
  );
  if (runRes.rowCount === 0) return null;

  const run = runRes.rows[0];
  const repoRes = await db.query(`SELECT * FROM repos WHERE scan_run_id = $1 ORDER BY rank ASC NULLS LAST`, [run.id]);
  const repos = repoRes.rows.map(mapRepoRowToRanked);

  const completedAt = run.completed_at ? new Date(run.completed_at) : new Date();
  const startedAt = run.started_at ? new Date(run.started_at) : completedAt;

  return {
    runId: run.run_id,
    generatedAt: completedAt.toISOString(),
    mode: run.mode,
    limit: repos.length,
    repos,
    stats: {
      runId: run.run_id,
      startedAt: startedAt.toISOString(),
      finishedAt: completedAt.toISOString(),
      durationMs: completedAt.getTime() - startedAt.getTime(),
      sourceCounts: { 'github-search': 0, 'github-trending': 0, 'world-monitor': 0, 'trust-mmr': 0 },
      collectedCount: repos.length,
      normalizedCount: repos.length,
      dedupedCount: repos.length,
      rankedCount: repos.length,
    },
  };
}

export async function getLatestViabilityReportFromDb(hotReport: HotRepoReport): Promise<ViabilityReport | null> {
  const db = getPool();
  const runRes = await db.query(
    `SELECT * FROM scan_runs WHERE mode IN ('score', 'full', 'all') AND scored_count > 0 ORDER BY completed_at DESC NULLS LAST, created_at DESC LIMIT 1`,
  );
  if (runRes.rowCount === 0) return null;

  const run = runRes.rows[0];
  const scoreRes = await db.query(
    `SELECT vs.*, r.full_name
     FROM viability_scores vs
     LEFT JOIN repos r ON r.id = vs.repo_id
     WHERE vs.scan_run_id = $1
     ORDER BY vs.id ASC`,
    [run.id],
  );

  const byRepo = new Map(hotReport.repos.map((r) => [r.fullName.toLowerCase(), r]));

  const repos: ViabilityRepoScore[] = scoreRes.rows
    .map((row) => {
      const repo = byRepo.get(String(row.full_name ?? '').toLowerCase());
      if (!repo) return null;
      return {
        repo,
        viabilityScore: Number(row.viability_score ?? 0),
        verdict: row.verdict,
        confidence: 0,
        suggestedMonetizationModel: '',
        reasons: row.reasons ?? [],
        factorScores: {
          commercialPotential: Number(row.commercial_potential ?? 0),
          monetizationClarity: Number(row.monetization_clarity ?? 0),
          userBasePotential: Number(row.user_base_potential ?? 0),
          marketSize: Number(row.market_size ?? 0),
          technicalFeasibility: Number(row.technical_feasibility ?? 0),
          competitionPressure: Number(row.competition_pressure ?? 0),
        },
        signals: {
          hasReadme: false,
          readmeLength: 0,
          matchedCommercialKeywords: [],
          matchedMarketKeywords: [],
          matchedMonetizationKeywords: [],
        },
      } as ViabilityRepoScore;
    })
    .filter(Boolean) as ViabilityRepoScore[];

  const summary = {
    total: repos.length,
    doIt: repos.filter((x) => x.verdict === 'DO IT').length,
    maybe: repos.filter((x) => x.verdict === 'MAYBE').length,
    skip: repos.filter((x) => x.verdict === 'SKIP').length,
    notableCount: repos.filter((x) => x.viabilityScore >= 60).length,
    averageScore: Number((repos.reduce((s, x) => s + x.viabilityScore, 0) / Math.max(1, repos.length)).toFixed(2)),
    topDoIt: repos.filter((x) => x.verdict === 'DO IT').slice(0, 10).map((x) => x.repo.fullName),
  };

  return {
    runId: run.run_id,
    generatedAt: (run.completed_at ? new Date(run.completed_at) : new Date()).toISOString(),
    sourceReportRunId: hotReport.runId,
    sourceReportPath: `db://scan_runs/${hotReport.runId}`,
    mode: run.mode,
    repos,
    summary,
  };
}


export type EvaluationJobStatus = 'queued' | 'running' | 'completed' | 'failed';

export interface EvaluationResultRecord {
  jobId: string;
  repoFullName: string;
  repoUrl: string;
  viabilityScore: number;
  verdict: string;
  confidence: number;
  suggestedMonetizationModel: string;
  factorScores: unknown;
  reasons: string[];
  signals: Record<string, unknown>;
  rankedRepo: RankedRepo;
}

export async function createEvaluationJob(input: { id: string; repoUrl: string }): Promise<void> {
  const db = getPool();
  await db.query(
    `INSERT INTO evaluation_jobs (id, repo_url, status, created_at, updated_at)
     VALUES ($1, $2, 'queued', NOW(), NOW())`,
    [input.id, input.repoUrl],
  );
}

export async function markEvaluationJobRunning(input: { id: string; repoFullName?: string }): Promise<void> {
  const db = getPool();
  await db.query(
    `UPDATE evaluation_jobs
     SET status = 'running', repo_full_name = COALESCE($2, repo_full_name), updated_at = NOW()
     WHERE id = $1`,
    [input.id, input.repoFullName ?? null],
  );
}

export async function markEvaluationJobFailed(input: { id: string; error: string }): Promise<void> {
  const db = getPool();
  await db.query(
    `UPDATE evaluation_jobs
     SET status = 'failed', error = $2, updated_at = NOW(), completed_at = NOW()
     WHERE id = $1`,
    [input.id, input.error],
  );
}

export async function markEvaluationJobCompleted(input: { id: string; repoFullName?: string }): Promise<void> {
  const db = getPool();
  await db.query(
    `UPDATE evaluation_jobs
     SET status = 'completed', repo_full_name = COALESCE($2, repo_full_name), updated_at = NOW(), completed_at = NOW()
     WHERE id = $1`,
    [input.id, input.repoFullName ?? null],
  );
}

export async function upsertEvaluationResult(result: EvaluationResultRecord): Promise<void> {
  const db = getPool();
  await db.query(
    `INSERT INTO evaluation_results (
      job_id, repo_full_name, repo_url, viability_score, verdict, confidence,
      suggested_monetization_model, factor_scores, reasons, signals, ranked_repo
    ) VALUES (
      $1, $2, $3, $4, $5, $6,
      $7, $8, $9, $10, $11
    )
    ON CONFLICT (job_id)
    DO UPDATE SET
      repo_full_name = EXCLUDED.repo_full_name,
      repo_url = EXCLUDED.repo_url,
      viability_score = EXCLUDED.viability_score,
      verdict = EXCLUDED.verdict,
      confidence = EXCLUDED.confidence,
      suggested_monetization_model = EXCLUDED.suggested_monetization_model,
      factor_scores = EXCLUDED.factor_scores,
      reasons = EXCLUDED.reasons,
      signals = EXCLUDED.signals,
      ranked_repo = EXCLUDED.ranked_repo`,
    [
      result.jobId,
      result.repoFullName,
      result.repoUrl,
      result.viabilityScore,
      result.verdict,
      result.confidence,
      result.suggestedMonetizationModel,
      JSON.stringify(result.factorScores),
      result.reasons,
      JSON.stringify(result.signals),
      JSON.stringify(result.rankedRepo),
    ],
  );
}

export async function getEvaluationJobById(jobId: string): Promise<any | null> {
  const db = getPool();
  const res = await db.query(
    `SELECT * FROM evaluation_jobs WHERE id = $1 LIMIT 1`,
    [jobId],
  );
  return res.rowCount ? res.rows[0] : null;
}

export async function getEvaluationResultByJobId(jobId: string): Promise<any | null> {
  const db = getPool();
  const res = await db.query(
    `SELECT * FROM evaluation_results WHERE job_id = $1 LIMIT 1`,
    [jobId],
  );
  return res.rowCount ? res.rows[0] : null;
}
