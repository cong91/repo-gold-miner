"use client";

import { useTranslations } from "next-intl";
import { Download, Printer } from "lucide-react";

export function ReportActions() {
  const t = useTranslations("common");

  const printReport = () => {
    window.print();
  };

  const exportPdf = () => {
    window.print();
  };

  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <button
        type="button"
        onClick={exportPdf}
        className="inline-flex items-center gap-2 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-200 transition hover:border-cyan-500/40 hover:bg-zinc-800"
      >
        <Download className="h-4 w-4" />
        {t("exportPdf")}
      </button>
      <button
        type="button"
        onClick={printReport}
        className="inline-flex items-center gap-2 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-200 transition hover:border-cyan-500/40 hover:bg-zinc-800"
      >
        <Printer className="h-4 w-4" />
        {t("print")}
      </button>
    </div>
  );
}
