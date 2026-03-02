import path from 'node:path';
import type { ViabilityReport } from '../domain/types.js';
import { writeText } from './writer-extended.js';

function formatRepoSection(index: number, item: ViabilityReport['repos'][number]): string {
  const reasons = item.reasons.map((reason) => `- ${reason}`).join('\n');
  return `## ${index + 1}. ${item.repo.fullName}\n\n- **Stars:** ${item.repo.stars.toLocaleString()}\n- **Growth (24h stars / 7d forks):** ${item.repo.starGrowth24h} / ${item.repo.forkGrowth7d}\n- **Viability Score:** ${item.viabilityScore}\n- **Verdict:** ${item.verdict}\n- **Suggested Monetization:** ${item.suggestedMonetizationModel}\n\n**Lý do:**\n${reasons}\n`;
}

export function buildViabilityMarkdown(report: ViabilityReport): string {
  const notable = report.repos.filter((item) => item.viabilityScore >= 60);
  const topDoIt = report.repos.filter((item) => item.verdict === 'DO IT').slice(0, 10);

  const lines: string[] = [];
  lines.push('# Viability Report');
  lines.push('');
  lines.push(`- Generated at: ${report.generatedAt}`);
  lines.push(`- Run ID: ${report.runId}`);
  lines.push(`- Source scan run: ${report.sourceReportRunId}`);
  lines.push(`- Total repos scored: ${report.summary.total}`);
  lines.push(`- Verdict breakdown: DO IT=${report.summary.doIt}, MAYBE=${report.summary.maybe}, SKIP=${report.summary.skip}`);
  lines.push('');

  lines.push('## Top 10 DO IT candidates');
  lines.push('');
  if (topDoIt.length === 0) {
    lines.push('_No DO IT candidate in this run._');
  } else {
    topDoIt.forEach((item, idx) => {
      lines.push(`${idx + 1}. **${item.repo.fullName}** — score ${item.viabilityScore}, confidence ${item.confidence}`);
    });
  }
  lines.push('');

  lines.push('## Notable repos (score >= 60)');
  lines.push('');
  if (notable.length === 0) {
    lines.push('_No notable repo for this threshold._');
  } else {
    notable.forEach((item, idx) => lines.push(formatRepoSection(idx, item)));
  }

  return lines.join('\n');
}

export async function persistViabilityMarkdown(report: ViabilityReport, outputDir: string): Promise<string> {
  const content = buildViabilityMarkdown(report);
  const filePath = path.resolve(outputDir, 'viability-report.md');
  await writeText(filePath, content);
  return filePath;
}
