import { getTranslations } from "next-intl/server";
import { AppShell } from "@/components/app-shell";
import { ReposTable } from "@/components/repos-table";
import { getMergedRepos } from "@/lib/repo-data";

export const dynamic = "force-dynamic";

export default async function ReposPage() {
  const [repos, t] = await Promise.all([getMergedRepos(), getTranslations("repos")]);

  return (
    <AppShell>
      <section className="mb-6">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="mt-1 text-sm text-zinc-400">{t("subtitle")}</p>
      </section>

      <ReposTable repos={repos} />
    </AppShell>
  );
}
