import fs from 'node:fs/promises';
import path from 'node:path';
import { reportSchema, viabilityReportSchema } from '../domain/schemas.js';
import type { BlueprintBundle, HotRepoReport, ViabilityReport } from '../domain/types.js';
import { initTrendLabDb, saveBlueprintBundleToDb, saveHotReportToDb, saveViabilityReportToDb } from '../db/repository.js';
import { slugifyRepoName } from '../templates/slug.js';

interface MigrateSummary {
  hotReportImported: boolean;
  viabilityReportImported: boolean;
  blueprintCount: number;
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function readJson<T>(filePath: string): Promise<T> {
  const raw = await fs.readFile(filePath, 'utf8');
  return JSON.parse(raw) as T;
}

async function loadHotReport(outputDir: string): Promise<HotRepoReport | null> {
  const hotPath = path.resolve(outputDir, 'hot-repos-report.json');
  if (!(await fileExists(hotPath))) return null;

  const json = await readJson<HotRepoReport>(hotPath);
  return reportSchema.parse(json);
}

async function loadViabilityReport(outputDir: string): Promise<ViabilityReport | null> {
  const viabilityPath = path.resolve(outputDir, 'viability-report.json');
  if (!(await fileExists(viabilityPath))) return null;

  const json = await readJson<ViabilityReport>(viabilityPath);
  return viabilityReportSchema.parse(json);
}

async function loadBlueprintBundle(
  outputDir: string,
  hot: HotRepoReport | null,
  viability: ViabilityReport | null,
): Promise<{ bundle: BlueprintBundle; contentsByRepo: Record<string, string> } | null> {
  const blueprintDir = path.resolve(outputDir, 'saas-blueprints');
  if (!(await fileExists(blueprintDir))) return null;

  const names = await fs.readdir(blueprintDir);
  const markdownFiles = names.filter((name) => name.endsWith('.md') && !name.startsWith('_'));
  if (markdownFiles.length === 0) return null;

  const repoNameBySlug = new Map<string, string>();
  for (const repo of hot?.repos ?? []) {
    repoNameBySlug.set(slugifyRepoName(repo.fullName), repo.fullName);
  }
  for (const item of viability?.repos ?? []) {
    repoNameBySlug.set(slugifyRepoName(item.repo.fullName), item.repo.fullName);
  }

  const scoreByRepo = new Map<string, { viabilityScore: number; verdict: string; pricing: string }>();
  for (const item of viability?.repos ?? []) {
    scoreByRepo.set(item.repo.fullName, {
      viabilityScore: item.viabilityScore,
      verdict: item.verdict,
      pricing: item.suggestedMonetizationModel,
    });
  }

  const generatedAt = viability?.generatedAt ?? hot?.generatedAt ?? new Date().toISOString();
  const sourceViabilityRunId = viability?.runId ?? `legacy_${Date.now()}`;

  const contentsByRepo: Record<string, string> = {};
  const blueprints: BlueprintBundle['blueprints'] = [];

  for (const fileName of markdownFiles) {
    const filePath = path.resolve(blueprintDir, fileName);
    const content = await fs.readFile(filePath, 'utf8');
    const slug = fileName.replace(/\.md$/i, '');
    const repoFullName = repoNameBySlug.get(slug) ?? slug.replace(/-/g, '/');

    const score = scoreByRepo.get(repoFullName);
    const viabilityScore = score?.viabilityScore ?? 0;
    const verdict = (score?.verdict ?? 'SKIP') as 'DO IT' | 'MAYBE' | 'SKIP';
    const pricingModel = score?.pricing ?? 'Freemium product-led subscription';

    contentsByRepo[repoFullName] = content;
    blueprints.push({
      repoFullName,
      fileName,
      filePath,
      viabilityScore,
      verdict,
      pricingModel,
    });
  }

  return {
    bundle: {
      generatedAt,
      sourceViabilityRunId,
      blueprints,
      outputDir: blueprintDir,
      masterReportPath: path.resolve(outputDir, 'master-report.md'),
    },
    contentsByRepo,
  };
}

async function main(): Promise<void> {
  const outputDirArg = process.argv.find((x) => x.startsWith('--output-dir='));
  const outputDir = outputDirArg ? outputDirArg.split('=')[1] : path.resolve(process.cwd(), 'output');

  console.log(`\n[1/4] Init PostgreSQL schema...`);
  await initTrendLabDb();
  console.log(`✅ Schema ready`);

  console.log(`\n[2/4] Import hot-repos-report.json ...`);
  const hotReport = await loadHotReport(outputDir);
  if (hotReport) {
    await saveHotReportToDb(hotReport);
    console.log(`✅ Imported hot report: ${hotReport.runId} (${hotReport.repos.length} repos)`);
  } else {
    console.log(`⚠️ Skip: output/hot-repos-report.json not found`);
  }

  console.log(`\n[3/4] Import viability-report.json ...`);
  const viabilityReport = await loadViabilityReport(outputDir);
  if (viabilityReport) {
    await saveViabilityReportToDb(viabilityReport);
    console.log(`✅ Imported viability report: ${viabilityReport.runId} (${viabilityReport.repos.length} rows)`);
  } else {
    console.log(`⚠️ Skip: output/viability-report.json not found`);
  }

  console.log(`\n[4/4] Import blueprints markdown ...`);
  const blueprint = await loadBlueprintBundle(outputDir, hotReport, viabilityReport);
  if (blueprint) {
    await saveBlueprintBundleToDb(blueprint.bundle, blueprint.contentsByRepo);
    console.log(`✅ Imported blueprints: ${blueprint.bundle.blueprints.length}`);
  } else {
    console.log(`⚠️ Skip: output/saas-blueprints/*.md not found`);
  }

  const summary: MigrateSummary = {
    hotReportImported: Boolean(hotReport),
    viabilityReportImported: Boolean(viabilityReport),
    blueprintCount: blueprint?.bundle.blueprints.length ?? 0,
  };

  console.log(`\n🎯 Migration completed`);
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((error) => {
  console.error('❌ Migration failed:', error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
