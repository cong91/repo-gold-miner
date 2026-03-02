import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { reportSchema } from '../src/domain/schemas.js';

const root = path.resolve(process.cwd());
const outputPath = path.join(root, 'output', 'hot-repos-report.json');

execSync('npx tsx src/index.ts --mode=scan --limit=10', {
  cwd: root,
  stdio: 'inherit',
  env: {
    ...process.env,
    LOG_LEVEL: 'warn',
  },
});

if (!fs.existsSync(outputPath)) {
  throw new Error(`Expected output not found: ${outputPath}`);
}

const raw = fs.readFileSync(outputPath, 'utf8');
const report = JSON.parse(raw);
reportSchema.parse(report);

if (!Array.isArray(report.repos) || report.repos.length === 0) {
  throw new Error('Expected at least one ranked repo in report');
}

console.log(JSON.stringify({
  ok: true,
  validated: true,
  outputPath,
  topRepo: report.repos[0].fullName,
  topScore: report.repos[0].hotScore,
}, null, 2));
