import "server-only";
import { Pool } from "pg";

const dbUrl =
  process.env.DATABASE_URL ||
  process.env.TRENDLAB_DATABASE_URL ||
  "postgres://trendlab:trendlab@localhost:55432/trendlab";

declare global {
  // eslint-disable-next-line no-var
  var __trendlab_db_pool__: Pool | undefined;
}

export function getDbPool(): Pool {
  if (!global.__trendlab_db_pool__) {
    global.__trendlab_db_pool__ = new Pool({ connectionString: dbUrl });
  }
  return global.__trendlab_db_pool__;
}

export async function ensureTrendlabSchema(): Promise<void> {
  const db = getDbPool();

  await db.query(`
    CREATE TABLE IF NOT EXISTS scan_runs (
      id SERIAL PRIMARY KEY,
      run_id VARCHAR(100) UNIQUE NOT NULL,
      mode VARCHAR(20),
      repos_count INT DEFAULT 0,
      scored_count INT DEFAULT 0,
      blueprint_count INT DEFAULT 0,
      started_at TIMESTAMP,
      completed_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS repos (
      id SERIAL PRIMARY KEY,
      scan_run_id INT REFERENCES scan_runs(id),
      full_name VARCHAR(255) NOT NULL,
      name VARCHAR(255),
      owner VARCHAR(255),
      url VARCHAR(500),
      description TEXT,
      stars INT DEFAULT 0,
      forks INT DEFAULT 0,
      star_growth_24h INT DEFAULT 0,
      fork_growth_7d INT DEFAULT 0,
      hot_score DECIMAL(5,2) DEFAULT 0,
      confidence DECIMAL(5,2) DEFAULT 0,
      rank INT,
      language VARCHAR(100),
      topics TEXT[],
      commercial_hints TEXT[],
      source_signals TEXT[],
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS viability_scores (
      id SERIAL PRIMARY KEY,
      repo_id INT REFERENCES repos(id),
      scan_run_id INT REFERENCES scan_runs(id),
      viability_score DECIMAL(5,2) DEFAULT 0,
      verdict VARCHAR(20),
      commercial_potential DECIMAL(5,2),
      monetization_clarity DECIMAL(5,2),
      user_base_potential DECIMAL(5,2),
      market_size DECIMAL(5,2),
      technical_feasibility DECIMAL(5,2),
      competition_pressure DECIMAL(5,2),
      reasons TEXT[],
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS blueprints (
      id SERIAL PRIMARY KEY,
      repo_id INT REFERENCES repos(id),
      scan_run_id INT REFERENCES scan_runs(id),
      content TEXT,
      suggested_pricing VARCHAR(100),
      suggested_tech_stack TEXT[],
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS evaluation_jobs (
      id UUID PRIMARY KEY,
      repo_url VARCHAR(500) NOT NULL,
      repo_full_name VARCHAR(255),
      status VARCHAR(20) NOT NULL,
      error TEXT,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW(),
      completed_at TIMESTAMP
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS evaluation_results (
      id SERIAL PRIMARY KEY,
      job_id UUID UNIQUE NOT NULL REFERENCES evaluation_jobs(id) ON DELETE CASCADE,
      repo_full_name VARCHAR(255) NOT NULL,
      repo_url VARCHAR(500) NOT NULL,
      viability_score DECIMAL(5,2) NOT NULL,
      verdict VARCHAR(20) NOT NULL,
      confidence DECIMAL(5,2) NOT NULL,
      suggested_monetization_model TEXT,
      factor_scores JSONB NOT NULL,
      reasons TEXT[] NOT NULL DEFAULT '{}',
      signals JSONB NOT NULL DEFAULT '{}',
      ranked_repo JSONB NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
}
