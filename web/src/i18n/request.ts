import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import {
  defaultLocale,
  detectLocaleFromAcceptLanguage,
  isValidLocale,
  localeCookieName,
} from "@/i18n";

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const headerStore = await headers();

  const cookieLocale = cookieStore.get(localeCookieName)?.value;
  const headerLocale = detectLocaleFromAcceptLanguage(headerStore.get("accept-language"));
  const locale = isValidLocale(cookieLocale) ? cookieLocale : headerLocale ?? defaultLocale;

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
