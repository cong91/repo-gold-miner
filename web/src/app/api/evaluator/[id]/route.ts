import { NextResponse } from "next/server";
import { getEvaluationJob } from "@/lib/evaluator-store";

export async function GET(
  _: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

  const job = await getEvaluationJob(id);
  if (!job) {
    return NextResponse.json({ ok: false, error: "Evaluation job not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, job });
}
