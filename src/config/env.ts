import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

const envSchema = z.object({
  GITHUB_TOKEN: z.string().optional(),
  ENABLE_GITHUB_SEARCH: z.coerce.boolean().default(true),
  ENABLE_GITHUB_TRENDING: z.coerce.boolean().default(true),
  ENABLE_WORLD_MONITOR: z.coerce.boolean().default(true),
  ENABLE_TRUST_MMR: z.coerce.boolean().default(true),
  OUTPUT_DIR: z.string().default('./output'),
  SNAPSHOT_DIR: z.string().default('./snapshots'),
  HTTP_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
  MAX_RETRIES: z.coerce.number().int().nonnegative().default(3),
  RETRY_BASE_MS: z.coerce.number().int().positive().default(500),
  GITHUB_TRENDING_API_URL: z.string().url().default('https://github-trending-api.now.sh/repositories'),
  WORLD_MONITOR_URL: z.string().optional(),
  TRUST_MMR_URL: z.string().optional(),
  DATABASE_URL: z.string().optional(),
  TRENDLAB_DATABASE_URL: z.string().optional(),
});

function loadDotEnv(): void {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const rawValue = trimmed.slice(eqIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = rawValue;
    }
  }
}

loadDotEnv();

export const env = envSchema.parse(process.env);

export function resolveDatabaseUrl(): string {
  return env.DATABASE_URL ?? env.TRENDLAB_DATABASE_URL ?? 'postgres://trendlab:trendlab@localhost:55432/trendlab';
}
