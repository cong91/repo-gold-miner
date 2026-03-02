import "server-only";

import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { ensureTrendlabSchema, getDbPool } from "@/lib/db";

export type EvaluationJobStatus = "queued" | "running" | "completed" | "failed";

export interface EvaluationApiResult {
  repoFullName: string;
  repoUrl: string;
  viabilityScore: number;
  verdict: "DO IT" | "MAYBE" | "SKIP";
  confidence: number;
  suggestedMonetizationModel: string;
  factorScores: Record<string, number>;
  reasons: string[];
  signals: Record<string, unknown>;
  rankedRepo: Record<string, unknown>;
}

export interface EvaluationJobRecord {
  id: string;
  repoUrl: string;
  repoFullName: string | null;
  status: EvaluationJobStatus;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  result: EvaluationApiResult | null;
}

const PROJECT_ROOT = process.env.TRENDLAB_PROJECT_ROOT || "/app";
const EVALUATION_SCRIPT = process.env.TRENDLAB_EVALUATION_SCRIPT || "/app/dist/src/scripts/run-evaluation-job.js";

async function getDb() {
  await ensureTrendlabSchema();
  return getDbPool();
}

function mapRowToJob(row: any, resultRow?: any): EvaluationJobRecord {
  return {
    id: String(row.id),
    repoUrl: String(row.repo_url),
    repoFullName: row.repo_full_name ? String(row.repo_full_name) : null,
    status: row.status as EvaluationJobStatus,
    error: row.error ? String(row.error) : null,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    completedAt: row.completed_at ? new Date(row.completed_at).toISOString() : null,
    result: resultRow
      ? {
          repoFullName: String(resultRow.repo_full_name),
          repoUrl: String(resultRow.repo_url),
          viabilityScore: Number(resultRow.viability_score),
          verdict: resultRow.verdict,
          confidence: Number(resultRow.confidence),
          suggestedMonetizationModel: resultRow.suggested_monetization_model ?? "",
          factorScores: resultRow.factor_scores ?? {},
          reasons: resultRow.reasons ?? [],
          signals: resultRow.signals ?? {},
          rankedRepo: resultRow.ranked_repo ?? {},
        }
      : null,
  };
}

export async function createEvaluationJob(repoUrl: string) {
  const db = await getDb();
  const id = randomUUID();

  await db.query(
    `INSERT INTO evaluation_jobs (id, repo_url, status, created_at, updated_at)
     VALUES ($1, $2, 'queued', NOW(), NOW())`,
    [id, repoUrl],
  );

  void runEvaluationJob(id);

  return getEvaluationJob(id);
}

export async function getEvaluationJob(jobId: string): Promise<EvaluationJobRecord | null> {
  const db = await getDb();
  const jobRes = await db.query(`SELECT * FROM evaluation_jobs WHERE id = $1 LIMIT 1`, [jobId]);
  if (jobRes.rowCount === 0) return null;

  const resultRes = await db.query(`SELECT * FROM evaluation_results WHERE job_id = $1 LIMIT 1`, [jobId]);
  return mapRowToJob(jobRes.rows[0], resultRes.rows[0]);
}

async function runEvaluationJob(jobId: string) {
  const db = await getDb();
  const jobRes = await db.query(`SELECT * FROM evaluation_jobs WHERE id = $1 LIMIT 1`, [jobId]);
  if (jobRes.rowCount === 0) return;

  await db.query(`UPDATE evaluation_jobs SET status = 'running', updated_at = NOW() WHERE id = $1`, [jobId]);

  const child = spawn("node", [EVALUATION_SCRIPT, jobId], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      DATABASE_URL:
        process.env.DATABASE_URL ||
        process.env.TRENDLAB_DATABASE_URL ||
        "postgres://trendlab:trendlab@trendlab-postgres:5432/trendlab",
    },
    stdio: ["ignore", "pipe", "pipe"],
    shell: false,
  });

  let stderr = "";
  child.stderr.on("data", (data: Buffer) => {
    stderr += data.toString("utf-8");
  });

  child.on("error", async (error) => {
    await db.query(
      `UPDATE evaluation_jobs SET status = 'failed', error = $2, updated_at = NOW(), completed_at = NOW() WHERE id = $1`,
      [jobId, error.message],
    );
  });

  child.on("close", async (code) => {
    if (code === 0) return;
    const message = stderr.trim() || `Evaluation exited with code ${code ?? "unknown"}`;
    await db.query(
      `UPDATE evaluation_jobs SET status = 'failed', error = $2, updated_at = NOW(), completed_at = NOW() WHERE id = $1`,
      [jobId, message.slice(0, 2000)],
    );
  });
}
