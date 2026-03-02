import fs from 'node:fs/promises';
import path from 'node:path';
import type { BlueprintBundle, BlueprintDoc, ViabilityReport } from '../domain/types.js';
import { writeText } from '../output/writer-extended.js';
import { buildBlueprintMarkdown, resolvePricingModel } from '../templates/blueprint.js';
import { slugifyRepoName } from '../templates/slug.js';

async function cleanOldBlueprintFiles(blueprintOutputDir: string): Promise<void> {
  await fs.mkdir(blueprintOutputDir, { recursive: true });
  const entries = await fs.readdir(blueprintOutputDir, { withFileTypes: true });
  const deletions = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => fs.unlink(path.resolve(blueprintOutputDir, entry.name)));
  await Promise.all(deletions);
}

export async function generateBlueprints(input: {
  viabilityReport: ViabilityReport;
  outputDir: string;
}): Promise<BlueprintBundle> {
  const blueprintOutputDir = path.resolve(input.outputDir, 'saas-blueprints');
  const doItRepos = input.viabilityReport.repos.filter((item) => item.verdict === 'DO IT');

  await cleanOldBlueprintFiles(blueprintOutputDir);

  const blueprints: BlueprintDoc[] = [];

  for (const repoScore of doItRepos) {
    const fileName = `${slugifyRepoName(repoScore.repo.fullName)}.md`;
    const filePath = path.resolve(blueprintOutputDir, fileName);
    const content = buildBlueprintMarkdown(repoScore);
    await writeText(filePath, content);

    blueprints.push({
      repoFullName: repoScore.repo.fullName,
      fileName,
      filePath,
      viabilityScore: repoScore.viabilityScore,
      verdict: repoScore.verdict,
      pricingModel: resolvePricingModel(repoScore),
    });
  }

  const masterReportPath = path.resolve(input.outputDir, 'master-report.md');

  return {
    generatedAt: new Date().toISOString(),
    sourceViabilityRunId: input.viabilityReport.runId,
    blueprints,
    outputDir: blueprintOutputDir,
    masterReportPath,
  };
}
