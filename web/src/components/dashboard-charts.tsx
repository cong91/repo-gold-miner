"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RepoMerged } from "@/lib/types";

function useIsMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted;
}

const verdictColors: Record<string, string> = {
  "DO IT": "#34d399",
  MAYBE: "#fbbf24",
  SKIP: "#fb7185",
};

export function VerdictDistributionChart({ repos }: { repos: RepoMerged[] }) {
  const t = useTranslations("verdicts");
  const mounted = useIsMounted();

  const data = useMemo(() => {
    const doIt = repos.filter((repo) => repo.verdict === "DO IT").length;
    const maybe = repos.filter((repo) => repo.verdict === "MAYBE").length;
    const skip = repos.filter((repo) => repo.verdict === "SKIP").length;

    return [
      { key: "DO IT", name: t("doIt"), value: doIt },
      { key: "MAYBE", name: t("maybe"), value: maybe },
      { key: "SKIP", name: t("skip"), value: skip },
    ];
  }, [repos, t]);

  if (!mounted) return <div className="h-72 w-full animate-pulse rounded-md bg-zinc-900/60" />;

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={96} label>
            {data.map((entry) => (
              <Cell key={entry.key} fill={verdictColors[entry.key] ?? "#a1a1aa"} />
            ))}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HotScoreDistributionChart({ repos }: { repos: RepoMerged[] }) {
  const mounted = useIsMounted();
  const lineData = useMemo(() => {
    const sorted = [...repos].sort((a, b) => (b.hotScore ?? 0) - (a.hotScore ?? 0));
    return sorted.map((repo, index) => ({
      rank: index + 1,
      hotScore: Number((repo.hotScore ?? 0).toFixed(2)),
      repo: repo.fullName,
    }));
  }, [repos]);

  if (!mounted) return <div className="h-72 w-full animate-pulse rounded-md bg-zinc-900/60" />;

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={lineData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
          <XAxis dataKey="rank" tick={{ fill: "#a1a1aa", fontSize: 12 }} />
          <YAxis tick={{ fill: "#a1a1aa", fontSize: 12 }} />
          <Tooltip contentStyle={{ background: "#09090b", border: "1px solid #27272a" }} />
          <Line type="monotone" dataKey="hotScore" stroke="#22d3ee" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TopHotScoreBarChart({ repos }: { repos: RepoMerged[] }) {
  const mounted = useIsMounted();
  const barData = useMemo(() => {
    return [...repos]
      .sort((a, b) => (b.hotScore ?? 0) - (a.hotScore ?? 0))
      .slice(0, 8)
      .map((repo) => ({
        name: repo.name,
        hotScore: Number((repo.hotScore ?? 0).toFixed(2)),
      }));
  }, [repos]);

  if (!mounted) return <div className="h-72 w-full animate-pulse rounded-md bg-zinc-900/60" />;

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={barData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
          <XAxis dataKey="name" tick={{ fill: "#a1a1aa", fontSize: 11 }} />
          <YAxis tick={{ fill: "#a1a1aa", fontSize: 12 }} />
          <Tooltip contentStyle={{ background: "#09090b", border: "1px solid #27272a" }} />
          <Bar dataKey="hotScore" fill="#22d3ee" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
