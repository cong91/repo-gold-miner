import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/components/app-shell";
import { ReportActions } from "@/components/report-actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getMasterReportMarkdown } from "@/lib/repo-data";

export const dynamic = "force-dynamic";

export default async function MasterReportPage() {
  const [markdown, t] = await Promise.all([
    getMasterReportMarkdown(),
    getTranslations("report"),
  ]);

  return (
    <AppShell>
      <section className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
          <p className="mt-1 text-sm text-zinc-400">{t("subtitle")}</p>
        </div>
        <ReportActions />
      </section>

      <Card>
        <CardHeader>
          <CardTitle>{t("cardTitle")}</CardTitle>
          <CardDescription>{t("cardDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          {markdown ? (
            <article className="prose-dark max-w-none animate-in fade-in duration-300">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
            </article>
          ) : (
            <p className="text-sm text-zinc-400">{t("empty")}</p>
          )}
        </CardContent>
      </Card>
    </AppShell>
  );
}
