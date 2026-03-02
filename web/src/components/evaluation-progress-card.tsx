"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { EvaluationJobView } from "@/lib/types";

export function EvaluationProgressCard({ job }: { job: EvaluationJobView | null }) {
  const t = useTranslations("validator");
  const tCommon = useTranslations("common");

  if (!job) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("jobStatusTitle")}</CardTitle>
        <CardDescription>
          {t("jobId")}: {job.id}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p>
          {tCommon("status")}: <span className="font-semibold uppercase">{job.status}</span>
        </p>
        <p>
          {t("repoUrl")}: <span className="font-medium text-zinc-300">{job.repoUrl}</span>
        </p>
        {job.error ? (
          <p className="text-rose-300">
            {tCommon("error")}: {job.error}
          </p>
        ) : null}
        {job.status === "queued" || job.status === "running" ? (
          <p className="text-zinc-400">{t("polling")}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
