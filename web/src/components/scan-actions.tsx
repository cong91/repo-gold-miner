"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type ScanResult = {
  ok: boolean;
  scanId: string;
  status: "queued" | "running" | "completed" | "failed";
  progress: number;
  message: string;
  startedAt: string;
  completedAt?: string;
  error?: string;
  logs?: string[];
};

const terminalStates = new Set(["completed", "failed"]);

export function ScanActions() {
  const t = useTranslations("scan");
  const tCommon = useTranslations("common");

  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);

  const runScan = async () => {
    setIsLoading(true);
    setResult(null);

    try {
      const res = await fetch("/api/scan", { method: "POST" });
      const data = (await res.json()) as ScanResult;
      setResult(data);

      if (!data.scanId) {
        setIsLoading(false);
        return;
      }

      const poll = async () => {
        try {
          const statusRes = await fetch(`/api/scan/status?scanId=${encodeURIComponent(data.scanId)}`);
          const statusData = (await statusRes.json()) as ScanResult;
          setResult(statusData);

          if (!terminalStates.has(statusData.status)) {
            setTimeout(poll, 1500);
          } else {
            setIsLoading(false);
          }
        } catch (error) {
          setResult((prev) => ({
            ...(prev ?? data),
            status: "failed",
            progress: 100,
            error: (error as Error).message,
            message: t("pollingFailed", { message: (error as Error).message }),
            ok: false,
          }));
          setIsLoading(false);
        }
      };

      void poll();
    } catch (error) {
      setResult({
        ok: false,
        scanId: "n/a",
        status: "failed",
        progress: 100,
        message: t("scanRequestFailed"),
        startedAt: new Date().toISOString(),
        error: (error as Error).message,
      });
      setIsLoading(false);
    }
  };

  const progress = useMemo(() => Math.max(0, Math.min(100, result?.progress ?? 0)), [result?.progress]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <Button onClick={runScan} disabled={isLoading} className="min-w-[130px]">
          {isLoading ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t("running")}
            </span>
          ) : (
            t("runScan")
          )}
        </Button>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">{t("viewRunResult")}</Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>{t("latestAction")}</DialogTitle>
              <DialogDescription>{t("latestActionDesc")}</DialogDescription>
            </DialogHeader>
            {!result ? (
              <p className="text-sm text-zinc-400">{t("noResultYet")}</p>
            ) : (
              <div className="space-y-3">
                <div className="grid gap-2 rounded-md border border-zinc-800 bg-zinc-900/40 p-3 text-xs text-zinc-300 md:grid-cols-2">
                  <p>{t("scanId")}: <span className="font-mono">{result.scanId}</span></p>
                  <p>{tCommon("status")}: <span className="font-semibold uppercase">{result.status}</span></p>
                  <p>{tCommon("progress")}: <span className="font-semibold">{progress}%</span></p>
                  <p>{tCommon("message")}: <span className="text-zinc-100">{result.message}</span></p>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <pre className="max-h-[360px] overflow-auto rounded-md border border-zinc-800 bg-zinc-900 p-3 text-xs text-zinc-200">
                  {(result.logs ?? [result.message]).join("\n")}
                </pre>

                {result.error ? <p className="text-xs text-rose-300">{tCommon("error")}: {result.error}</p> : null}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>

      {result ? (
        <div className="rounded-md border border-zinc-800 bg-zinc-900/40 p-3 text-xs text-zinc-300">
          <p className="mb-2 font-medium text-zinc-100">{t("liveStatus")}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>{tCommon("status")}: <b>{result.status}</b></span>
            <span>{tCommon("progress")}: <b>{progress}%</b></span>
            <span className="line-clamp-1">{result.message}</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
