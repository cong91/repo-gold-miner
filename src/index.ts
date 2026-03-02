import path from 'node:path';
import { Command } from 'commander';
import { env } from './config/env.js';
import { GitHubSearchCollector } from './connectors/github-search/collector.js';
import { GitHubTrendingCollector } from './connectors/github-trending/collector.js';
import { WorldMonitorCollector } from './connectors/world-monitor/collector.js';
import { TrustMmrConnector } from './connectors/trust-mmr/connector.js';
import { reportSchema, viabilityReportSchema } from './domain/schemas.js';
import type { Collector, HotRepoReport, PipelineStats, ViabilityReport } from './domain/types.js';
import { persistMasterReport } from './output/master-report.js';
import { buildReport, persistReport } from './output/report.js';
import { persistViabilityMarkdown } from './output/viability-markdown.js';
import { writeJsonl } from './output/writer.js';
import { collectAll } from './pipeline/collect.js';
import { generateBlueprints } from './pipeline/blueprint.js';
import { dedupeRepos } from './pipeline/dedupe.js';
import { engineerFeatures } from './pipeline/feature-engineering.js';
import { normalizeRecords } from './pipeline/normalize.js';
import { rankRepos } from './pipeline/rank.js';
import { buildViabilityReport, persistViabilityReport, scoreRepo } from './pipeline/score.js';
import { GitHubInsightService } from './services/github-insight.service.js';
import { emitBlueprintTemplates } from './templates/system-templates.js';
import { logger } from './utils/logger.js';
import { initTrendLabDb, saveBlueprintBundleToDb, saveHotReportToDb, saveViabilityReportToDb, getLatestHotReportFromDb, getLatestViabilityReportFromDb } from './db/repository.js';

interface CliOptions {
  mode: string;
  limit: number;
  language?: string;
}

interface ScanRunResult {
  report: HotRepoReport;
  outputPath: string;
}

interface ScoreRunResult {
  report: ViabilityReport;
  jsonPath: string;
  markdownPath: string;
}

function createRunId(now: Date): string {
  const part = now.toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  const rand = Math.random().toString(36).slice(2, 8);
  return `run_${part}_${rand}`;
}

function buildCollectors(): Collector[] {
  const list: Collector[] = [];
  if (env.ENABLE_GITHUB_SEARCH) list.push(new GitHubSearchCollector());
  if (env.ENABLE_GITHUB_TRENDING) list.push(new GitHubTrendingCollector());
  if (env.ENABLE_WORLD_MONITOR) list.push(new WorldMonitorCollector());
  if (env.ENABLE_TRUST_MMR) list.push(new TrustMmrConnector());
  return list;
}

async function runScan(options: CliOptions): Promise<ScanRunResult> {
  const startedAt = new Date();
  const runId = createRunId(startedAt);
  const context = {
    now: startedAt,
    limit: options.limit,
    language: options.language,
  };

  const collectors = buildCollectors();
  if (collectors.length === 0) {
    throw new Error('No collectors enabled. Check environment toggles.');
  }

  logger.info('Starting scan', {
    runId,
    mode: options.mode,
    limit: options.limit,
    collectors: collectors.map((c) => c.source),
  });

  const collected = await collectAll(collectors, context);
  const normalized = normalizeRecords(collected.records);
  const deduped = dedupeRepos(normalized);
  const featured = engineerFeatures(deduped, startedAt);
  const ranked = rankRepos(featured, options.limit);

  const finishedAt = new Date();
  const stats: PipelineStats = {
    runId,
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: finishedAt.getTime() - startedAt.getTime(),
    sourceCounts: collected.sourceCounts,
    collectedCount: collected.records.length,
    normalizedCount: normalized.length,
    dedupedCount: deduped.length,
    rankedCount: ranked.length,
  };

  const rawSnapshotPath = path.resolve(env.SNAPSHOT_DIR, 'raw', `${runId}.jsonl`);
  const normalizedSnapshotPath = path.resolve(env.SNAPSHOT_DIR, 'normalized', `${runId}.jsonl`);
  await writeJsonl(rawSnapshotPath, collected.records);
  await writeJsonl(normalizedSnapshotPath, deduped);

  const report = buildReport({
    runId,
    mode: options.mode,
    limit: options.limit,
    repos: ranked,
    stats,
  });

  reportSchema.parse(report);
  await saveHotReportToDb(report);
  const backupJsonPath = await persistReport(report);
  const outputPath = `db://scan_runs/${report.runId}`;

  logger.info('Scan completed', {
    runId,
    outputPath,
    backupJsonPath,
    rawSnapshotPath,
    normalizedSnapshotPath,
    topRepo: report.repos[0]?.fullName ?? null,
    topScore: report.repos[0]?.hotScore ?? null,
  });

  return { report, outputPath };
}

async function loadHotReport(): Promise<{ report: HotRepoReport; path: string }> {
  const dbReport = await getLatestHotReportFromDb();
  if (dbReport) {
    reportSchema.parse(dbReport);
    return { report: dbReport, path: `db://scan_runs/${dbReport.runId}` };
  }

  throw new Error('No hot report found in database. Run scan first.');
}

async function runScore(options: {
  mode: string;
  hotReport: HotRepoReport;
  sourceReportPath: string;
}): Promise<ScoreRunResult> {
  const scoringRunId = createRunId(new Date());
  const insightService = new GitHubInsightService();

  const scoredRepos = [] as Awaited<ReturnType<typeof scoreRepo>>[];

  for (const repo of options.hotReport.repos) {
    const insight = await insightService.fetchInsight(repo);
    const score = scoreRepo(repo, insight);
    scoredRepos.push(score);
  }

  const viabilityReport = buildViabilityReport({
    runId: scoringRunId,
    mode: options.mode,
    sourceReport: options.hotReport,
    sourceReportPath: options.sourceReportPath,
    scoredRepos,
  });

  viabilityReportSchema.parse(viabilityReport);

  await saveViabilityReportToDb(viabilityReport);
  const backupJsonPath = await persistViabilityReport(viabilityReport, env.OUTPUT_DIR);
  const jsonPath = `db://scan_runs/${viabilityReport.runId}`;
  const markdownPath = await persistViabilityMarkdown(viabilityReport, env.OUTPUT_DIR);

  logger.info('Scoring completed', {
    runId: scoringRunId,
    sourceRunId: options.hotReport.runId,
    total: viabilityReport.summary.total,
    doIt: viabilityReport.summary.doIt,
    maybe: viabilityReport.summary.maybe,
    skip: viabilityReport.summary.skip,
    backupJsonPath,
  });

  return {
    report: viabilityReport,
    jsonPath,
    markdownPath,
  };
}

async function loadViabilityReport(): Promise<{ report: ViabilityReport; path: string }> {
  const hot = await getLatestHotReportFromDb();
  if (hot) {
    const dbReport = await getLatestViabilityReportFromDb(hot);
    if (dbReport) {
      viabilityReportSchema.parse(dbReport);
      return { report: dbReport, path: `db://scan_runs/${dbReport.runId}` };
    }
  }

  throw new Error('No viability report found in database. Run score/all first.');
}

async function runBlueprint(input: {
  hotReport: HotRepoReport;
  viabilityReport: ViabilityReport;
}): Promise<{ masterReportPath: string; blueprintDir: string; blueprintCount: number }> {
  const blueprintBundle = await generateBlueprints({
    viabilityReport: input.viabilityReport,
    outputDir: env.OUTPUT_DIR,
  });

  const templateArtifacts = await emitBlueprintTemplates(env.OUTPUT_DIR);

  const blueprintContents = Object.fromEntries(
    await Promise.all(
      blueprintBundle.blueprints.map(async (bp) => {
        const fs = await import('node:fs/promises');
        const content = await fs.readFile(bp.filePath, 'utf8');
        return [bp.repoFullName, content] as const;
      }),
    ),
  );
  await saveBlueprintBundleToDb(blueprintBundle, blueprintContents);

  const masterReportPath = await persistMasterReport({
    hotReport: input.hotReport,
    viabilityReport: input.viabilityReport,
    blueprintBundle,
    outputDir: env.OUTPUT_DIR,
  });

  logger.info('Blueprint generation completed', {
    doItCount: input.viabilityReport.summary.doIt,
    blueprintCount: blueprintBundle.blueprints.length,
    templateCount: templateArtifacts.length,
    masterReportPath,
  });

  return {
    masterReportPath,
    blueprintDir: blueprintBundle.outputDir,
    blueprintCount: blueprintBundle.blueprints.length,
  };
}

const program = new Command();

program
  .name('repo-gold-miner')
  .description('Hot Statistic Repo Agent - Phase 1/2/3 Data + Scoring + Factory')
  .option('--mode <mode>', 'Execution mode', 'scan')
  .option('--limit <number>', 'Top N repos in report', '20')
  .option('--language <language>', 'Filter by programming language')
  .action(async (opts: { mode: string; limit: string; language?: string }) => {
    const parsed: CliOptions = {
      mode: opts.mode,
      limit: Number.parseInt(opts.limit, 10),
      language: opts.language,
    };

    if (!Number.isFinite(parsed.limit) || parsed.limit <= 0 || parsed.limit > 200) {
      throw new Error('Invalid --limit (must be integer 1..200)');
    }

    const mode = parsed.mode;

    if (mode === 'scan') {
      const scan = await runScan(parsed);
      console.log(JSON.stringify({ ok: true, mode, runId: scan.report.runId, outputPath: scan.outputPath }, null, 2));
      return;
    }

    if (mode === 'score') {
      const { report: hotReport, path: hotPath } = await loadHotReport();
      const score = await runScore({ mode, hotReport, sourceReportPath: hotPath });
      console.log(
        JSON.stringify(
          {
            ok: true,
            mode,
            sourceRunId: hotReport.runId,
            runId: score.report.runId,
            viabilityJson: score.jsonPath,
            viabilityMarkdown: score.markdownPath,
            doIt: score.report.summary.doIt,
          },
          null,
          2,
        ),
      );
      return;
    }

    if (mode === 'full') {
      const scan = await runScan(parsed);
      const score = await runScore({ mode, hotReport: scan.report, sourceReportPath: scan.outputPath });
      console.log(
        JSON.stringify(
          {
            ok: true,
            mode,
            scanRunId: scan.report.runId,
            scoreRunId: score.report.runId,
            hotReportPath: scan.outputPath,
            viabilityJson: score.jsonPath,
            viabilityMarkdown: score.markdownPath,
          },
          null,
          2,
        ),
      );
      return;
    }

    if (mode === 'blueprint') {
      const { report: hotReport } = await loadHotReport();
      const { report: viabilityReport } = await loadViabilityReport();
      const blueprint = await runBlueprint({ hotReport, viabilityReport });
      console.log(
        JSON.stringify(
          {
            ok: true,
            mode,
            blueprintCount: blueprint.blueprintCount,
            blueprintDir: blueprint.blueprintDir,
            masterReportPath: blueprint.masterReportPath,
          },
          null,
          2,
        ),
      );
      return;
    }

    if (mode === 'all') {
      const scan = await runScan(parsed);
      const score = await runScore({ mode, hotReport: scan.report, sourceReportPath: scan.outputPath });
      const blueprint = await runBlueprint({ hotReport: scan.report, viabilityReport: score.report });
      console.log(
        JSON.stringify(
          {
            ok: true,
            mode,
            scanRunId: scan.report.runId,
            scoreRunId: score.report.runId,
            blueprintCount: blueprint.blueprintCount,
            hotReportPath: scan.outputPath,
            viabilityJson: score.jsonPath,
            viabilityMarkdown: score.markdownPath,
            masterReportPath: blueprint.masterReportPath,
          },
          null,
          2,
        ),
      );
      return;
    }

    throw new Error(`Unsupported mode: ${mode}`);
  });

initTrendLabDb().then(() => program.parseAsync(process.argv)).catch((error) => {
  logger.error('CLI execution failed', { error: error instanceof Error ? error.message : String(error) });
  process.exitCode = 1;
});
