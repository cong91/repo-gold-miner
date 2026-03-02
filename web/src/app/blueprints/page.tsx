import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/components/app-shell";
import { VerdictBadge } from "@/components/verdict-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getBlueprints } from "@/lib/repo-data";

export const dynamic = "force-dynamic";

export default async function BlueprintsPage() {
  const [blueprints, t, tCommon] = await Promise.all([
    getBlueprints(),
    getTranslations("blueprints"),
    getTranslations("common"),
  ]);

  return (
    <AppShell>
      <section className="mb-6">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="mt-1 text-sm text-zinc-400">{t("subtitle")}</p>
      </section>

      {blueprints.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-sm text-zinc-400">{t("empty")}</CardContent>
        </Card>
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {blueprints.map((bp) => (
            <Card key={bp.slug}>
              <CardHeader>
                <CardTitle className="line-clamp-2 text-base">{bp.title}</CardTitle>
                <CardDescription className="line-clamp-1">{bp.repoKeyGuess ?? bp.slug}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">{tCommon("verdict")}</span>
                  <VerdictBadge verdict={bp.verdict} />
                </div>
                <p>
                  <span className="text-zinc-400">{t("suggestedPricing")}:</span> {bp.suggestedPricing ?? tCommon("na")}
                </p>
                <p className="line-clamp-2">
                  <span className="text-zinc-400">{t("techStack")}:</span> {bp.techStack?.join(", ") || tCommon("na")}
                </p>
                <Link href={`/blueprints/${bp.slug}`} className="inline-block rounded-md border border-zinc-700 px-3 py-1.5 text-xs hover:bg-zinc-900">
                  {t("viewFull")}
                </Link>
              </CardContent>
            </Card>
          ))}
        </section>
      )}
    </AppShell>
  );
}
