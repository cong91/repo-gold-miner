import { NextResponse } from "next/server";
import { getDashboardStats } from "@/lib/repo-data";

export async function GET() {
  const stats = await getDashboardStats();
  return NextResponse.json({ ok: true, stats });
}
