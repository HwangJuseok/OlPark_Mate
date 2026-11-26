import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import "./globals.css";
import { AppHeader } from "@/components/layout/AppHeader";
import { BottomTabs } from "@/components/layout/BottomTabs";
import { SwRegister } from "@/components/layout/SwRegister";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("common");
  return {
    title: { default: `${t("appName")} — ${t("tagline")}`, template: `%s · ${t("appName")}` },
    description: t("tagline"),
    applicationName: "OlPark Agent",
    appleWebApp: { capable: true, title: "OlPark", statusBarStyle: "default" },
    icons: { icon: "/icons/icon.svg", apple: "/icons/icon-192.png" },
  };
}

export const viewport: Viewport = {
  themeColor: "#0b1f3a",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations();
  const c = await cookies();
  const cls = [c.get("olpark_lg")?.value === "1" ? "lg" : "", c.get("olpark_hc")?.value === "1" ? "hc" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <html lang={locale} className={cls}>
      <body className="min-h-dvh">
        <a href="#main" className="skip-link">
          {t("a11y.skip")}
        </a>
        <NextIntlClientProvider>
          <AppHeader />
          <main id="main" className="mx-auto w-full max-w-3xl px-4 pt-3 pb-safe">
            {children}
            <footer className="muted mt-10 mb-4 text-center text-xs">{t("common.footer")}</footer>
          </main>
          <BottomTabs />
          <SwRegister />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
