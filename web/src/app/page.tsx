import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/components/app-shell";
import { ScanActions } from "@/components/scan-actions";
import { HotScoreDistributionChart, TopHotScoreBarChart, VerdictDistributionChart } from "@/components/dashboard-charts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDashboardStats, getMergedRepos } from "@/lib/repo-data";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [stats, repos, tDashboard, tCommon, tVerdicts] = await Promise.all([
    getDashboardStats(),
    getMergedRepos(),
    getTranslations("dashboard"),
    getTranslations("common"),
    getTranslations("verdicts"),
  ]);

  return (
    <AppShell>
      <section className="mb-6 space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{tDashboard("title")}</h1>
        <p className="text-sm text-zinc-400">{tDashboard("subtitle")}</p>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="transition duration-300 hover:-translate-y-0.5 hover:border-cyan-500/40 hover:shadow-lg hover:shadow-cyan-500/10">
          <CardHeader>
            <CardTitle>{tDashboard("reposScanned")}</CardTitle>
            <CardDescription>{tDashboard("currentHotReport")}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-cyan-300">{stats.scannedRepos}</p>
          </CardContent>
        </Card>

        <Card className="transition duration-300 hover:-translate-y-0.5 hover:border-emerald-500/40 hover:shadow-lg hover:shadow-emerald-500/10">
          <CardHeader>
            <CardTitle>{tVerdicts("doIt")}</CardTitle>
            <CardDescription>{tDashboard("buildNowCandidates")}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-emerald-300">{stats.doIt}</p>
          </CardContent>
        </Card>

        <Card className="transition duration-300 hover:-translate-y-0.5 hover:border-amber-500/40 hover:shadow-lg hover:shadow-amber-500/10">
          <CardHeader>
            <CardTitle>{tVerdicts("maybe")}</CardTitle>
            <CardDescription>{tDashboard("needExtraValidation")}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-amber-300">{stats.maybe}</p>
          </CardContent>
        </Card>

        <Card className="transition duration-300 hover:-translate-y-0.5 hover:border-rose-500/40 hover:shadow-lg hover:shadow-rose-500/10">
          <CardHeader>
            <CardTitle>{tVerdicts("skip")}</CardTitle>
            <CardDescription>{tDashboard("lowViability")}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-rose-300">{stats.skip}</p>
          </CardContent>
        </Card>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{tDashboard("quickActions")}</CardTitle>
            <CardDescription>{tDashboard("quickActionsDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ScanActions />
            <div className="flex flex-wrap gap-2">
              <Link href="/repos" className="rounded-md border border-zinc-700 px-3 py-2 text-sm transition hover:border-cyan-500/40 hover:bg-zinc-900">
                {tCommon("viewRepos")}
              </Link>
              <Link href="/blueprints" className="rounded-md border border-zinc-700 px-3 py-2 text-sm transition hover:border-cyan-500/40 hover:bg-zinc-900">
                {tCommon("viewBlueprints")}
              </Link>
              <Link href="/report" className="rounded-md border border-zinc-700 px-3 py-2 text-sm transition hover:border-cyan-500/40 hover:bg-zinc-900">
                {tCommon("openMasterReport")}
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{tDashboard("lastScanTime")}</CardTitle>
            <CardDescription>{tDashboard("lastScanTimeDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-zinc-200">{formatDateTime(stats.lastScanTime)}</p>
          </CardContent>
        </Card>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{tDashboard("verdictDistribution")}</CardTitle>
            <CardDescription>{tDashboard("verdictDistributionDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            <VerdictDistributionChart repos={repos} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{tDashboard("hotScoreCurve")}</CardTitle>
            <CardDescription>{tDashboard("hotScoreCurveDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            <HotScoreDistributionChart repos={repos} />
          </CardContent>
        </Card>
      </section>

      <section className="mt-4">
        <Card>
          <CardHeader>
            <CardTitle>{tDashboard("top8HotScore")}</CardTitle>
            <CardDescription>{tDashboard("top8HotScoreDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            <TopHotScoreBarChart repos={repos} />
          </CardContent>
        </Card>
      </section>
    </AppShell>
  );
}
