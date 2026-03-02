"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { verdictColor } from "@/lib/utils";
import type { EvaluationResultView } from "@/lib/types";

export function DecisionSummary({ result }: { result: EvaluationResultView }) {
  const t = useTranslations("validator");
  const tCommon = useTranslations("common");
  const tVerdict = useTranslations("verdicts");

  const verdictLabel =
    result.verdict === "DO IT"
      ? tVerdict("doIt")
      : result.verdict === "MAYBE"
        ? tVerdict("maybe")
        : tVerdict("skip");

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("decisionSummary")}</CardTitle>
        <CardDescription>{result.repoFullName}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p>
          {t("viabilityScore")}: <span className="font-semibold">{result.viabilityScore.toFixed(2)}</span>
        </p>
        <p>
          {t("confidence")}: <span className="font-semibold">{result.confidence.toFixed(2)}</span>
        </p>
        <div>
          {tCommon("verdict")}: <Badge className={verdictColor(result.verdict)}>{verdictLabel}</Badge>
        </div>
        <p>
          {t("suggestedMonetization")}: <span className="font-medium">{result.suggestedMonetizationModel || "-"}</span>
        </p>
      </CardContent>
    </Card>
  );
}
