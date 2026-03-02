import path from 'node:path';
import { env } from '../config/env.js';
import { reportSchema } from '../domain/schemas.js';
import type { HotRepoReport, PipelineStats, RankedRepo } from '../domain/types.js';
import { writeJson } from './writer.js';

export function buildReport(input: {
  runId: string;
  mode: string;
  limit: number;
  repos: RankedRepo[];
  stats: PipelineStats;
}): HotRepoReport {
  const report: HotRepoReport = {
    runId: input.runId,
    generatedAt: new Date().toISOString(),
    mode: input.mode,
    limit: input.limit,
    repos: input.repos,
    stats: input.stats,
  };

  reportSchema.parse(report);
  return report;
}

export async function persistReport(report: HotRepoReport): Promise<string> {
  const filePath = path.resolve(env.OUTPUT_DIR, 'hot-repos-report.json');
  await writeJson(filePath, report);
  return filePath;
}
