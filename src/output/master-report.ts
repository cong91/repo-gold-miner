import path from 'node:path';
import type { BlueprintBundle, HotRepoReport, ViabilityReport } from '../domain/types.js';
import { writeText } from './writer-extended.js';

export function buildMasterReport(input: {
  hotReport: HotRepoReport;
  viabilityReport: ViabilityReport;
  blueprintBundle: BlueprintBundle;
}): string {
  const topScanned = input.hotReport.repos.slice(0, 10);
  const topViability = input.viabilityReport.repos.slice(0, 10);
  const doIt = input.viabilityReport.repos.filter((item) => item.verdict === 'DO IT');

  const lines: string[] = [];
  lines.push('# Master Report — Hot Statistic Repo Agent');
  lines.push('');
  lines.push(`- Generated at: ${new Date().toISOString()}`);
  lines.push(`- Hot report run: ${input.hotReport.runId}`);
  lines.push(`- Viability run: ${input.viabilityReport.runId}`);
  lines.push(`- Blueprints generated: ${input.blueprintBundle.blueprints.length}`);
  lines.push('');

  lines.push('## Executive summary');
  lines.push('');
  lines.push(`- Scanned repos: ${input.hotReport.repos.length}`);
  lines.push(`- Viability average score: ${input.viabilityReport.summary.averageScore}`);
  lines.push(`- Verdict split: DO IT=${input.viabilityReport.summary.doIt}, MAYBE=${input.viabilityReport.summary.maybe}, SKIP=${input.viabilityReport.summary.skip}`);
  lines.push(`- Build-ready candidates: ${doIt.length}`);
  lines.push('');

  lines.push('## Top repos scanned (by hot score)');
  lines.push('');
  topScanned.forEach((repo, index) => {
    lines.push(`${index + 1}. **${repo.fullName}** — hotScore ${repo.hotScore}, stars ${repo.stars.toLocaleString()}, growth24h ${repo.starGrowth24h}`);
  });
  lines.push('');

  lines.push('## Top viability scores');
  lines.push('');
  topViability.forEach((item, index) => {
    lines.push(`${index + 1}. **${item.repo.fullName}** — viability ${item.viabilityScore}, verdict ${item.verdict}, model: ${item.suggestedMonetizationModel}`);
  });
  lines.push('');

  lines.push('## DO IT candidates with blueprint links');
  lines.push('');
  if (input.blueprintBundle.blueprints.length === 0) {
    lines.push('_No DO IT candidates in this run._');
  } else {
    input.blueprintBundle.blueprints.forEach((bp, idx) => {
      lines.push(`${idx + 1}. **${bp.repoFullName}** — score ${bp.viabilityScore} — [Blueprint](./saas-blueprints/${bp.fileName})`);
    });
  }
  lines.push('');

  lines.push('## Action recommendation');
  lines.push('');
  lines.push('- Start with top 1-2 DO IT repos and validate demand via waitlist + outbound in 7 days.');
  lines.push('- Keep scope strict: one paid workflow, one ICP, one KPI.');
  lines.push('- Ship billing and onboarding in week 1 to test willingness-to-pay early.');

  return lines.join('\n');
}

export async function persistMasterReport(input: {
  hotReport: HotRepoReport;
  viabilityReport: ViabilityReport;
  blueprintBundle: BlueprintBundle;
  outputDir: string;
}): Promise<string> {
  const content = buildMasterReport(input);
  const filePath = path.resolve(input.outputDir, 'master-report.md');
  await writeText(filePath, content);
  return filePath;
}
