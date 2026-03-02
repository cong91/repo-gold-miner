import { NextResponse } from "next/server";
import { getViabilityReport } from "@/lib/repo-data";

export async function GET() {
  const report = await getViabilityReport();
  return NextResponse.json({ ok: true, report });
}
