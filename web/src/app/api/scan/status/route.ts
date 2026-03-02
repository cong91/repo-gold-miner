import { NextRequest, NextResponse } from "next/server";
import { getScanRun } from "@/lib/scan-store";

export async function GET(request: NextRequest) {
  const scanId = request.nextUrl.searchParams.get("scanId");

  if (!scanId) {
    return NextResponse.json({ ok: false, error: "scanId is required" }, { status: 400 });
  }

  const run = getScanRun(scanId);
  if (!run) {
    return NextResponse.json({ ok: false, error: "scan not found" }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    ...run,
    logs: run.logs.slice(-80),
  });
}
