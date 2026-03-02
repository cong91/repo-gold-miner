"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

function useIsMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted;
}

export function FactorRadarChart({ factorScores }: { factorScores?: Record<string, number> }) {
  const mounted = useIsMounted();
  const t = useTranslations("charts");
  const data = useMemo(() => {
    return Object.entries(factorScores ?? {}).map(([factor, score]) => ({
      factor,
      score: Number(score.toFixed(2)),
      fullMark: 100,
    }));
  }, [factorScores]);

  if (!mounted) {
    return <div className="h-80 w-full animate-pulse rounded-md bg-zinc-900/60" />;
  }

  if (data.length === 0) {
    return <p className="text-sm text-zinc-400">{t("noFactorScores")}</p>;
  }

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="#3f3f46" />
          <PolarAngleAxis dataKey="factor" tick={{ fill: "#d4d4d8", fontSize: 12 }} />
          <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: "#a1a1aa", fontSize: 10 }} />
          <Radar name={t("factorScore")} dataKey="score" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.3} />
          <Tooltip contentStyle={{ background: "#09090b", border: "1px solid #27272a" }} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
