"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DecisionSummary } from "@/components/decision-summary";
import { FactorBreakdownChart } from "@/components/factor-breakdown-chart";
import type { EvaluationResultView } from "@/lib/types";

export function EvaluationResultCard({ result }: { result: EvaluationResultView | null }) {
  const tCommon = useTranslations("common");
  const t = useTranslations("validator");

  if (!result) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <DecisionSummary result={result} />

      <Card>
        <CardHeader>
          <CardTitle>{tCommon("reasons")}</CardTitle>
          <CardDescription>{t("reasonsDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          {result.reasons.length > 0 ? (
            <ul className="space-y-2 text-sm">
              {result.reasons.map((reason) => (
                <li key={reason} className="rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2">
                  {reason}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-zinc-400">{t("noReasons")}</p>
          )}
        </CardContent>
      </Card>

      <div className="lg:col-span-2">
        <FactorBreakdownChart factorScores={result.factorScores} />
      </div>
    </div>
  );
}
