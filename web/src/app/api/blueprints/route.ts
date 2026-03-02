import { NextResponse } from "next/server";
import { getBlueprints } from "@/lib/repo-data";

export async function GET() {
  const blueprints = await getBlueprints();
  return NextResponse.json({ ok: true, count: blueprints.length, blueprints });
}
