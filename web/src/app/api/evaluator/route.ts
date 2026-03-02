import { NextRequest, NextResponse } from "next/server";
import { createEvaluationJob } from "@/lib/evaluator-store";

interface EvaluatorPostBody {
  repoUrl?: string;
  url?: string;
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    message: "Evaluator API is ready",
    acceptedBody: {
      repoUrl: "https://github.com/owner/repo",
      url: "https://github.com/owner/repo",
    },
  });
}

export async function POST(request: NextRequest) {
  let payload: EvaluatorPostBody;

  try {
    payload = (await request.json()) as EvaluatorPostBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const repoUrl = (payload.repoUrl ?? payload.url)?.trim();
  if (!repoUrl) {
    return NextResponse.json({ ok: false, error: "repoUrl or url is required" }, { status: 400 });
  }

  try {
    const job = await createEvaluationJob(repoUrl);
    if (!job) {
      return NextResponse.json({ ok: false, error: "Failed to create evaluation job" }, { status: 500 });
    }

    return NextResponse.json(
      {
        ok: true,
        job: {
          id: job.id,
          repoUrl: job.repoUrl,
          status: job.status,
          createdAt: job.createdAt,
        },
      },
      { status: 202 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Failed to create evaluation job",
      },
      { status: 500 },
    );
  }
}
