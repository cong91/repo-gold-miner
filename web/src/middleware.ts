import { NextRequest, NextResponse } from "next/server";
import {
  defaultLocale,
  detectLocaleFromAcceptLanguage,
  isValidLocale,
  localeCookieName,
} from "@/i18n";

export function middleware(request: NextRequest) {
  const response = NextResponse.next();

  const current = request.cookies.get(localeCookieName)?.value;
  if (isValidLocale(current)) return response;

  const detected = detectLocaleFromAcceptLanguage(request.headers.get("accept-language"));
  response.cookies.set(localeCookieName, detected ?? defaultLocale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });

  return response;
}

export const config = {
  matcher: ["/((?!api|_next|favicon.ico).*)"],
};
