import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/components/app-shell";
import { FactorRadarChart } from "@/components/factor-radar-chart";
import { VerdictBadge } from "@/components/verdict-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getRepoDetailByKey } from "@/lib/repo-data";
import { formatDateTime, formatNumber, formatScore, slugToRepoKey } from "@/lib/utils";

export default async function RepoDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const repoKey = slugToRepoKey(slug);

  const [detail, t, tCommon] = await Promise.all([
    getRepoDetailByKey(repoKey),
    getTranslations("repoDetail"),
    getTranslations("common"),
  ]);

  if (!detail) return notFound();

  const { repo, blueprint } = detail;

  return (
    <AppShell>
      <section className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{repo.fullName}</h1>
          <p className="text-sm text-zinc-400">{repo.description || tCommon("noDescription")}</p>
        </div>
        <VerdictBadge verdict={repo.verdict} />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="transition duration-300 hover:-translate-y-0.5 hover:border-cyan-500/40">
          <CardHeader>
            <CardTitle>{t("stars")}</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">{formatNumber(repo.stars)}</CardContent>
        </Card>
        <Card className="transition duration-300 hover:-translate-y-0.5 hover:border-cyan-500/40">
          <CardHeader>
            <CardTitle>{t("forks")}</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">{formatNumber(repo.forks)}</CardContent>
        </Card>
        <Card className="transition duration-300 hover:-translate-y-0.5 hover:border-cyan-500/40">
          <CardHeader>
            <CardTitle>{t("growth24h")}</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">{formatScore(repo.starGrowth24h)}</CardContent>
        </Card>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("signalsScores")}</CardTitle>
            <CardDescription>{t("signalsScoresDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <p>{t("hotScore")}: <span className="font-semibold">{formatScore(repo.hotScore)}</span></p>
            <p>{t("viabilityScore")}: <span className="font-semibold">{formatScore(repo.viabilityScore)}</span></p>
            <p>{t("monetizationModel")}: <span className="font-semibold">{repo.suggestedMonetizationModel ?? "-"}</span></p>
            <p>{t("pushedAt")}: <span className="font-semibold">{formatDateTime(repo.pushedAt)}</span></p>

            <div className="pt-2">
              <p className="mb-2 font-semibold">{tCommon("factorScores")}</p>
              <div className="space-y-1">
                {Object.entries(repo.factorScores ?? {}).map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between rounded border border-zinc-800 bg-zinc-900/60 px-2 py-1 transition hover:border-cyan-500/30">
                    <span className="text-zinc-300">{key}</span>
                    <span className="font-medium">{formatScore(value)}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("viabilityRadar")}</CardTitle>
            <CardDescription>{t("viabilityRadarDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            <FactorRadarChart factorScores={repo.factorScores} />
          </CardContent>
        </Card>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{tCommon("repository")}</CardTitle>
            <CardDescription>{t("repositoryDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>{tCommon("language")}: <span className="font-semibold">{repo.language ?? tCommon("na")}</span></p>
            <p>{tCommon("openIssues")}: <span className="font-semibold">{formatNumber(repo.openIssues)}</span></p>
            <p>{tCommon("created")}: <span className="font-semibold">{formatDateTime(repo.createdAt)}</span></p>
            <p>{tCommon("topics")}: {(repo.topics?.length ?? 0) > 0 ? repo.topics.join(", ") : tCommon("na")}</p>
            <a href={repo.url} target="_blank" rel="noreferrer" className="inline-block rounded border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-cyan-300 transition hover:bg-cyan-500/20">
              {tCommon("openGitHub")}
            </a>
            <div className="pt-3 text-xs text-zinc-500">
              <Link href="/repos" className="transition hover:text-zinc-300">{tCommon("backToList")}</Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{tCommon("reasons")}</CardTitle>
            <CardDescription>{t("reasonsDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            {(repo.reasons?.length ?? 0) > 0 ? (
              <ul className="space-y-2 text-sm text-zinc-300">
                {repo.reasons?.map((reason) => (
                  <li key={reason} className="rounded-md border border-zinc-800 bg-zinc-900/50 px-3 py-2">
                    {reason}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-zinc-400">{t("noReasons")}</p>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="mt-4">
        <Card>
          <CardHeader>
            <CardTitle>{t("blueprint")}</CardTitle>
            <CardDescription>
              {blueprint ? t("blueprintAvailable") : t("blueprintMissing")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {blueprint ? (
              <article className="prose-dark max-w-none animate-in fade-in duration-300">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{blueprint.content}</ReactMarkdown>
              </article>
            ) : (
              <p className="text-sm text-zinc-400">{t("blueprintMissingContent")}</p>
            )}
          </CardContent>
        </Card>
      </section>
    </AppShell>
  );
}
