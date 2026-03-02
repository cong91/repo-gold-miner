import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/components/app-shell";
import { VerdictBadge } from "@/components/verdict-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getBlueprintBySlug } from "@/lib/repo-data";

export default async function BlueprintDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [blueprint, t, tCommon] = await Promise.all([
    getBlueprintBySlug(slug),
    getTranslations("blueprintDetail"),
    getTranslations("common"),
  ]);

  if (!blueprint) return notFound();

  return (
    <AppShell>
      <section className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{blueprint.title}</h1>
          <p className="text-sm text-zinc-400">{blueprint.repoKeyGuess ?? blueprint.filename}</p>
        </div>
        <VerdictBadge verdict={blueprint.verdict} />
      </section>

      <Card>
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <article className="prose-dark max-w-none">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{blueprint.content}</ReactMarkdown>
          </article>
          <div className="mt-4 text-xs text-zinc-500">
            <Link href="/blueprints" className="hover:text-zinc-300">{tCommon("backToBlueprints")}</Link>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
