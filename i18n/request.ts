import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, pickFromAcceptLanguage } from "./config";

// i18n 라우팅(/en/...) 없이 쿠키 기반으로 언어를 결정 (docs/decisions.md D-004)
export default getRequestConfig(async () => {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(c) ? c : pickFromAcceptLanguage((await headers()).get("accept-language"));
  const messages = (await import(`../messages/${locale}.json`)).default;
  return { locale: locale ?? DEFAULT_LOCALE, messages, timeZone: "Asia/Seoul" };
});
