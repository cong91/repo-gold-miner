export const locales = ["en", "vi"] as const;

export type AppLocale = (typeof locales)[number];

export const defaultLocale: AppLocale = "en";
export const localeCookieName = "NEXT_LOCALE";
export const localeStorageKey = "trendlab.locale";

export function isValidLocale(locale: string | undefined | null): locale is AppLocale {
  return !!locale && locales.includes(locale as AppLocale);
}

export function detectLocaleFromAcceptLanguage(acceptLanguage: string | null): AppLocale {
  if (!acceptLanguage) return defaultLocale;

  const lowered = acceptLanguage.toLowerCase();
  if (lowered.includes("vi")) return "vi";

  return defaultLocale;
}
