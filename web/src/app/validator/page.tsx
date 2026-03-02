"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AppShell } from "@/components/app-shell";
import { EvaluationProgressCard } from "@/components/evaluation-progress-card";
import { EvaluationResultCard } from "@/components/evaluation-result-card";
import { RepoUrlInputForm } from "@/components/repo-url-input-form";
import type { EvaluationJobView } from "@/lib/types";

export default function ValidatorPage() {
  const t = useTranslations("validator");
  const [jobId, setJobId] = useState<string | null>(null);
  const [job, setJob] = useState<EvaluationJobView | null>(null);
  const [loadingJob, setLoadingJob] = useState(false);

  useEffect(() => {
    if (!jobId) return;

    let cancelled = false;

    async function poll() {
      setLoadingJob(true);
      try {
        const res = await fetch(`/api/evaluator/${jobId}`, { cache: "no-store" });
        const data = await res.json();
        if (!cancelled && res.ok && data?.ok) {
          setJob(data.job as EvaluationJobView);
        }
      } finally {
        if (!cancelled) setLoadingJob(false);
      }
    }

    void poll();
    const interval = setInterval(() => {
      if (job?.status === "completed" || job?.status === "failed") return;
      void poll();
    }, 2000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [jobId, job?.status]);

  return (
    <AppShell>
      <section className="mb-5 space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-zinc-400">{t("subtitle")}</p>
      </section>

      <div className="space-y-4">
        <RepoUrlInputForm
          onSubmitJob={(id) => {
            setJobId(id);
            setJob(null);
          }}
        />

        <EvaluationProgressCard job={job} />

        {loadingJob && !job ? <p className="text-sm text-zinc-400">{t("loadingJob")}</p> : null}

        <EvaluationResultCard result={job?.result ?? null} />
      </div>
    </AppShell>
  );
}
