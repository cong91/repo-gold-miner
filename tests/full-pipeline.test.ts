import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { reportSchema, viabilityReportSchema } from '../src/domain/schemas.js';

const root = path.resolve(process.cwd());
const outputDir = path.join(root, 'output');
const hotReportPath = path.join(outputDir, 'hot-repos-report.json');
const viabilityJsonPath = path.join(outputDir, 'viability-report.json');
const viabilityMdPath = path.join(outputDir, 'viability-report.md');
const masterReportPath = path.join(outputDir, 'master-report.md');
const blueprintDir = path.join(outputDir, 'saas-blueprints');

execSync('npx tsx src/index.ts --mode=all --limit=8', {
  cwd: root,
  stdio: 'inherit',
  env: {
    ...process.env,
    LOG_LEVEL: 'warn',
  },
});

for (const requiredPath of [hotReportPath, viabilityJsonPath, viabilityMdPath, masterReportPath]) {
  if (!fs.existsSync(requiredPath)) {
    throw new Error(`Expected output not found: ${requiredPath}`);
  }
}

const hotReport = JSON.parse(fs.readFileSync(hotReportPath, 'utf8'));
reportSchema.parse(hotReport);

const viabilityReport = JSON.parse(fs.readFileSync(viabilityJsonPath, 'utf8'));
viabilityReportSchema.parse(viabilityReport);

if (!Array.isArray(viabilityReport.repos) || viabilityReport.repos.length === 0) {
  throw new Error('Expected at least one repo in viability report');
}

if (!fs.existsSync(blueprintDir)) {
  throw new Error(`Expected blueprint directory: ${blueprintDir}`);
}

const blueprintFiles = fs
  .readdirSync(blueprintDir)
  .filter((name) => name.endsWith('.md'));

const doItCount = viabilityReport.repos.filter((repo: { verdict: string }) => repo.verdict === 'DO IT').length;
if (blueprintFiles.length !== doItCount) {
  throw new Error(`Blueprint count mismatch: expected ${doItCount}, got ${blueprintFiles.length}`);
}

console.log(
  JSON.stringify(
    {
      ok: true,
      validated: true,
      scanRunId: hotReport.runId,
      scoreRunId: viabilityReport.runId,
      doItCount,
      blueprintCount: blueprintFiles.length,
    },
    null,
    2,
  ),
);
