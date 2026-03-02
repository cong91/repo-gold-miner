import { NextResponse } from "next/server";
import { getMergedRepos } from "@/lib/repo-data";

export async function GET() {
  const repos = await getMergedRepos();
  return NextResponse.json({ ok: true, count: repos.length, repos });
}
