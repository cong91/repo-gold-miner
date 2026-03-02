"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { verdictColor } from "@/lib/utils";
import { Verdict } from "@/lib/types";

export function VerdictBadge({ verdict }: { verdict?: Verdict }) {
  const t = useTranslations("common");
  const tVerdict = useTranslations("verdicts");

  const label =
    verdict === "DO IT"
      ? tVerdict("doIt")
      : verdict === "MAYBE"
        ? tVerdict("maybe")
        : verdict === "SKIP"
          ? tVerdict("skip")
          : t("na");

  return <Badge className={verdictColor(verdict)}>{label}</Badge>;
}
