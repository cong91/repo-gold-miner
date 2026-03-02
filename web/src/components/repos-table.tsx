"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Download, Search } from "lucide-react";
import { RepoMerged, Verdict } from "@/lib/types";
import { formatNumber, formatScore, repoKeyToSlug } from "@/lib/utils";
import { VerdictBadge } from "@/components/verdict-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type SortBy = "rank" | "hot" | "viability" | "stars";

export function ReposTable({ repos }: { repos: RepoMerged[] }) {
  const t = useTranslations("repos");
  const tCommon = useTranslations("common");
  const tVerdict = useTranslations("verdicts");

  const verdictFilters: Array<{ key: "ALL" | Verdict; label: string }> = [
    { key: "ALL", label: tCommon("all") },
    { key: "DO IT", label: tVerdict("doIt") },
    { key: "MAYBE", label: tVerdict("maybe") },
    { key: "SKIP", label: tVerdict("skip") },
  ];

  const [sortBy, setSortBy] = useState<SortBy>("rank");
  const [search, setSearch] = useState("");

  const normalizedSearch = search.trim().toLowerCase();

  const searchedRepos = useMemo(() => {
    if (!normalizedSearch) return repos;
    return repos.filter((repo) => {
      const haystack = [repo.fullName, repo.name, repo.owner, repo.description]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [normalizedSearch, repos]);

  const getFilteredSorted = (verdict: "ALL" | Verdict) => {
    const filtered = searchedRepos.filter((repo) => (verdict === "ALL" ? true : repo.verdict === verdict));

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "hot":
          return (b.hotScore ?? 0) - (a.hotScore ?? 0);
        case "viability":
          return (b.viabilityScore ?? 0) - (a.viabilityScore ?? 0);
        case "stars":
          return (b.stars ?? 0) - (a.stars ?? 0);
        case "rank":
        default:
          return (a.rank ?? 9999) - (b.rank ?? 9999);
      }
    });
  };

  const downloadCsv = () => {
    const headers = [
      "rank",
      "repo",
      "owner",
      "description",
      "stars",
      "forks",
      "star_growth_24h",
      "hot_score",
      "viability_score",
      "verdict",
      "url",
    ];

    const rows = searchedRepos.map((repo) => [
      repo.rank ?? "",
      repo.name ?? "",
      repo.owner ?? "",
      (repo.description ?? "").replaceAll("\n", " "),
      repo.stars ?? 0,
      repo.forks ?? 0,
      repo.starGrowth24h ?? 0,
      repo.hotScore ?? 0,
      repo.viabilityScore ?? "",
      repo.verdict ?? "",
      repo.url ?? "",
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "hot-repos-export.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderTable = (verdict: "ALL" | Verdict) => {
    const sorted = getFilteredSorted(verdict);

    if (sorted.length === 0) {
      return <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-6 text-sm text-zinc-400">{t("emptyFilter")}</div>;
    }

    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("rank")}</TableHead>
            <TableHead>{t("repo")}</TableHead>
            <TableHead>{t("stars")}</TableHead>
            <TableHead>{t("forks")}</TableHead>
            <TableHead>{t("starGrowth24h")}</TableHead>
            <TableHead>{t("hotScore")}</TableHead>
            <TableHead>{t("viability")}</TableHead>
            <TableHead>{tCommon("verdict")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((repo) => (
            <TableRow key={repo.repoKey} className="transition hover:bg-zinc-900/70">
              <TableCell>{repo.rank}</TableCell>
              <TableCell>
                <Link href={`/repos/${repoKeyToSlug(repo.repoKey)}`} className="font-medium text-cyan-300 transition hover:text-cyan-200 hover:underline">
                  {repo.fullName}
                </Link>
              </TableCell>
              <TableCell>{formatNumber(repo.stars)}</TableCell>
              <TableCell>{formatNumber(repo.forks)}</TableCell>
              <TableCell>{formatScore(repo.starGrowth24h)}</TableCell>
              <TableCell>{formatScore(repo.hotScore)}</TableCell>
              <TableCell>{formatScore(repo.viabilityScore)}</TableCell>
              <TableCell>
                <VerdictBadge verdict={repo.verdict} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  };

  const stats = useMemo(
    () => ({
      all: searchedRepos.length,
      doIt: searchedRepos.filter((x) => x.verdict === "DO IT").length,
      maybe: searchedRepos.filter((x) => x.verdict === "MAYBE").length,
      skip: searchedRepos.filter((x) => x.verdict === "SKIP").length,
    }),
    [searchedRepos],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="w-full rounded-md border border-zinc-700 bg-zinc-900 py-2 pl-9 pr-3 text-sm text-zinc-100 outline-none transition focus:border-cyan-500/60"
          />
        </div>

        <button
          type="button"
          onClick={downloadCsv}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-200 transition hover:border-cyan-500/40 hover:bg-zinc-800"
        >
          <Download className="h-4 w-4" />
          {tCommon("exportCsv")}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-zinc-400">{tCommon("sort")}:</span>
        {[
          { key: "rank", label: t("rank") },
          { key: "hot", label: t("hotScore") },
          { key: "viability", label: t("viability") },
          { key: "stars", label: t("stars") },
        ].map((opt) => (
          <button
            key={opt.key}
            className={`rounded-md px-3 py-1.5 transition ${sortBy === opt.key ? "bg-cyan-500 text-black" : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800"}`}
            onClick={() => setSortBy(opt.key as SortBy)}
            type="button"
          >
            {opt.label}
          </button>
        ))}
      </div>

      <Tabs defaultValue="ALL">
        <TabsList>
          {verdictFilters.map((item) => {
            const count =
              item.key === "ALL"
                ? stats.all
                : item.key === "DO IT"
                  ? stats.doIt
                  : item.key === "MAYBE"
                    ? stats.maybe
                    : stats.skip;
            return <TabsTrigger key={item.key} value={item.key}>{item.label} ({count})</TabsTrigger>;
          })}
        </TabsList>

        {verdictFilters.map((item) => (
          <TabsContent key={item.key} value={item.key}>
            {renderTable(item.key)}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
