import { NextResponse } from "next/server";
import { getRepoDetailByKey } from "@/lib/repo-data";
import { slugToRepoKey } from "@/lib/utils";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const detail = await getRepoDetailByKey(slugToRepoKey(slug));

  if (!detail) {
    return NextResponse.json({ ok: false, error: "Repo not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, ...detail });
}
