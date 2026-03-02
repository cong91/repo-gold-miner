import "server-only";

import path from "node:path";
import fs from "node:fs";
import { spawn } from "node:child_process";

export type ScanStatus = "queued" | "running" | "completed" | "failed";

export interface ScanRun {
  scanId: string;
  status: ScanStatus;
  progress: number;
  message: string;
  startedAt: string;
  completedAt?: string;
  error?: string;
  logs: string[];
}

const PROJECT_ROOT = path.resolve(process.cwd(), "..");

type ScanStore = Map<string, ScanRun>;

function getStore(): ScanStore {
  const key = "__repo_gold_miner_scan_store__";
  const globalRef = globalThis as unknown as Record<string, ScanStore | undefined>;
  if (!globalRef[key]) {
    globalRef[key] = new Map<string, ScanRun>();
  }
  return globalRef[key]!;
}

function appendLogs(run: ScanRun, chunk: string) {
  const lines = chunk
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);

  if (lines.length === 0) return;

  run.logs.push(...lines);
  if (run.logs.length > 300) {
    run.logs = run.logs.slice(-300);
  }

  const progressByLogs = Math.min(90, 10 + run.logs.length * 1.2);
  run.progress = Math.max(run.progress, progressByLogs);
  run.message = lines[lines.length - 1] ?? run.message;
}

export function createScanRun(scanId: string) {
  const run: ScanRun = {
    scanId,
    status: "queued",
    progress: 0,
    message: "Queued",
    startedAt: new Date().toISOString(),
    logs: ["Scan queued"],
  };

  getStore().set(scanId, run);

  void runScanPipeline(scanId);

  return run;
}

export function getScanRun(scanId: string) {
  return getStore().get(scanId) ?? null;
}

async function runScanPipeline(scanId: string) {
  const run = getStore().get(scanId);
  if (!run) return;

  run.status = "running";
  run.progress = 5;

  const compiledCli = path.join(PROJECT_ROOT, "dist", "src", "index.js");
  const hasCompiledCli = fs.existsSync(compiledCli);
  const command = hasCompiledCli ? "node" : "npx";
  const args = hasCompiledCli ? [compiledCli, "--mode=all"] : ["tsx", "src/index.ts", "--mode=all"];

  run.message = hasCompiledCli ? "Starting scan pipeline (compiled CLI)..." : "Starting scan pipeline (tsx CLI)...";
  run.logs.push(`Starting: ${command} ${args.join(" ")}`);

  const child = spawn(command, args, {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      DATABASE_URL:
        process.env.DATABASE_URL ||
        process.env.TRENDLAB_DATABASE_URL ||
        "postgres://trendlab:trendlab@trendlab-postgres:5432/trendlab",
      OUTPUT_DIR: process.env.OUTPUT_DIR || "/tmp/trendlab-output",
      SNAPSHOT_DIR: process.env.SNAPSHOT_DIR || "/tmp/trendlab-snapshots",
    },
    stdio: ["ignore", "pipe", "pipe"],
    shell: false,
  });

  child.stdout.on("data", (data: Buffer) => {
    appendLogs(run, data.toString("utf-8"));
  });

  child.stderr.on("data", (data: Buffer) => {
    appendLogs(run, data.toString("utf-8"));
  });

  child.on("error", (error) => {
    run.status = "failed";
    run.progress = 100;
    run.error = error.message;
    run.message = `Scan failed: ${error.message}`;
    run.logs.push(`ERROR: ${error.message}`);
    run.completedAt = new Date().toISOString();
  });

  child.on("close", (code) => {
    run.completedAt = new Date().toISOString();
    if (code === 0) {
      run.status = "completed";
      run.progress = 100;
      run.message = "Scan completed";
      run.logs.push("Scan completed successfully.");
      return;
    }

    run.status = "failed";
    run.progress = 100;
    run.message = `Scan exited with code ${code ?? "unknown"}`;
    run.error = run.message;
    run.logs.push(run.message);
  });
}
