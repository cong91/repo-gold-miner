import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { Verdict } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function repoKeyToSlug(repoKey: string) {
  return repoKey.replaceAll("/", "__");
}

export function slugToRepoKey(slug: string) {
  return slug.replaceAll("__", "/");
}

export function formatNumber(num?: number) {
  if (typeof num !== "number") return "-";
  return new Intl.NumberFormat("en-US").format(num);
}

export function formatScore(value?: number) {
  if (typeof value !== "number") return "-";
  return value.toFixed(2);
}

export function formatDateTime(value?: string | null) {
  if (!value) return "N/A";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(dt);
}

export function verdictColor(verdict?: Verdict) {
  switch (verdict) {
    case "DO IT":
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/40";
    case "MAYBE":
      return "bg-amber-500/15 text-amber-300 border-amber-500/40";
    case "SKIP":
      return "bg-rose-500/15 text-rose-300 border-rose-500/40";
    default:
      return "bg-zinc-500/15 text-zinc-300 border-zinc-500/40";
  }
}
