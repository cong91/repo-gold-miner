import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createScanRun } from "@/lib/scan-store";

export async function POST() {
  const scanId = randomUUID();
  const run = createScanRun(scanId);

  return NextResponse.json({
    ok: true,
    scanId,
    status: run.status,
    progress: run.progress,
    message: run.message,
    startedAt: run.startedAt,
  });
}
