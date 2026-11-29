import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { Suspense } from "react";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { AppHeader } from "@/components/layout/AppHeader";
import { BottomTabs } from "@/components/layout/BottomTabs";
import { NavProgress } from "@/components/layout/NavProgress";
import { PageWidth } from "@/components/layout/PageWidth";
import { SwRegister } from "@/components/layout/SwRegister";
import { PageSources, SourcesProvider } from "@/components/ui/SourceBadge";
import { SITE_URL } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("common");
  return {
    title: { default: t("appName"), template: `%s · ${t("appName")}` },
    description: t("tagline"),
    applicationName: "올팍메이트",
    appleWebApp: { capable: true, title: "올팍메이트", statusBarStyle: "default" },
    icons: { icon: "/icons/icon.svg", apple: "/icons/icon-192.png" },
    metadataBase: new URL(SITE_URL),
    // 카카오톡·메신저 링크 미리보기
    openGraph: { type: "website", siteName: t("appName"), title: t("appName"), description: t("tagline"), images: [{ url: "/icons/icon-512.png", width: 512, height: 512 }] },
    twitter: { card: "summary", title: t("appName"), description: t("tagline"), images: ["/icons/icon-512.png"] },
  };
}

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#1b1f25" }],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations();
  const c = await cookies();
  const cls = [c.get("olpark_lg")?.value === "1" ? "lg" : "", c.get("olpark_dark")?.value === "1" ? "dark" : "", c.get("olpark_contrast")?.value === "1" ? "hc" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <html lang={locale} className={cls}>
      <body className="min-h-dvh">
        <a href="#main" className="skip-link">
          {t("a11y.skip")}
        </a>
        <NextIntlClientProvider>
          {/* 링크를 누른 순간부터 새 화면까지 상단 진행 표시줄(useSearchParams 때문에 Suspense) */}
          <Suspense fallback={null}>
            <NavProgress />
          </Suspense>
          <AppHeader />
          <SourcesProvider>
            <main id="main" className="w-full px-4 pt-4 pb-safe lg:px-6 lg:pt-6">
              <PageWidth>
                {children}
                <PageSources />
                <footer className="muted mt-6 mb-4 text-center text-xs">{t("common.footer")}</footer>
              </PageWidth>
            </main>
          </SourcesProvider>
          <BottomTabs />
          <SwRegister />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
