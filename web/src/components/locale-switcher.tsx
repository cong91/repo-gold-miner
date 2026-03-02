"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { defaultLocale, localeCookieName, localeStorageKey, locales, type AppLocale } from "@/i18n";

const localeMeta: Record<AppLocale, { flag: string; shortLabel: string }> = {
  en: { flag: "🇺🇸", shortLabel: "EN" },
  vi: { flag: "🇻🇳", shortLabel: "VI" },
};

export function LocaleSwitcher() {
  const activeLocale = (useLocale() as AppLocale) || defaultLocale;
  const [mounted, setMounted] = useState(false);
  const t = useTranslations("locale");

  useEffect(() => {
    setMounted(true);
  }, []);

  const setLocale = (locale: AppLocale) => {
    if (!mounted) return;

    document.cookie = `${localeCookieName}=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    window.localStorage.setItem(localeStorageKey, locale);
    window.location.reload();
  };

  useEffect(() => {
    if (!mounted) return;

    const stored = window.localStorage.getItem(localeStorageKey);
    if (stored && locales.includes(stored as AppLocale) && stored !== activeLocale) {
      document.cookie = `${localeCookieName}=${stored}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
      window.location.reload();
      return;
    }

    window.localStorage.setItem(localeStorageKey, activeLocale);
  }, [activeLocale, mounted]);

  return (
    <div className="flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-900/70 p-1">
      {locales.map((locale) => {
        const meta = localeMeta[locale];
        const isActive = locale === activeLocale;
        const label = locale === "en" ? t("english") : t("vietnamese");

        return (
          <button
            key={locale}
            type="button"
            onClick={() => setLocale(locale)}
            aria-pressed={isActive}
            aria-label={`${t("switchLabel")}: ${label}`}
            title={`${t("switchLabel")}: ${label}`}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
              isActive
                ? "bg-cyan-400 text-black"
                : "text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100"
            }`}
          >
            <span>{meta.flag}</span>
            <span>{meta.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
