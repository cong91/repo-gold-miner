import { NextResponse } from "next/server";
import { getBlueprintBySlug } from "@/lib/repo-data";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const blueprint = await getBlueprintBySlug(slug);

  if (!blueprint) {
    return NextResponse.json({ ok: false, error: "Blueprint not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, blueprint });
}
