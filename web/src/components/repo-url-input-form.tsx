"use client";

import { FormEvent, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function RepoUrlInputForm({ onSubmitJob }: { onSubmitJob: (jobId: string) => void }) {
  const t = useTranslations("validator");
  const [repoUrl, setRepoUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const value = repoUrl.trim();
    if (!value) {
      setError(t("inputRequired"));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/evaluator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: value }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || t("submitFailed"));
      }

      const jobId: string | undefined = data?.job?.id;
      if (!jobId) throw new Error(t("missingJobId"));

      onSubmitJob(jobId);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("submitFailed"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("submitTitle")}</CardTitle>
        <CardDescription>{t("submitDesc")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-3" onSubmit={handleSubmit}>
          <input
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder={t("submitPlaceholder")}
            className="h-10 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-500 focus:outline-none"
          />
          <div className="flex items-center gap-2">
            <Button type="submit" disabled={submitting}>
              {submitting ? t("submitting") : t("evaluate")}
            </Button>
          </div>
          {error ? <p className="text-sm text-rose-300">{error}</p> : null}
        </form>
      </CardContent>
    </Card>
  );
}
