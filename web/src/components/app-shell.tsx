"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { BarChart3, FileText, Flame, LayoutDashboard, Rocket, FlaskConical } from "lucide-react";
import { LocaleSwitcher } from "@/components/locale-switcher";

export function AppShell({ children }: { children: React.ReactNode }) {
  const tNav = useTranslations("nav");
  const tBrand = useTranslations("brand");

  const navItems = [
    { href: "/", label: tNav("dashboard"), icon: LayoutDashboard },
    { href: "/repos", label: tNav("repos"), icon: Flame },
    { href: "/blueprints", label: tNav("blueprints"), icon: Rocket },
    { href: "/report", label: tNav("report"), icon: FileText },
    { href: "/validator", label: tNav("validator"), icon: FlaskConical },
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <Link href="/" className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
            <BarChart3 className="h-4 w-4" />
            {tBrand("name")}
          </Link>
          <div className="flex items-center gap-2">
            <nav className="flex items-center gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-xs text-zinc-300 transition hover:bg-zinc-900 hover:text-zinc-100"
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <LocaleSwitcher />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 md:px-6">{children}</main>
    </div>
  );
}
