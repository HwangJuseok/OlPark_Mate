import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { PrefsControls } from "./PrefsControls";
import { TopNav } from "./TopNav";

/** 상단 바: 서비스 이름만(로고 배지·소개 문구 없음) + (넓은 화면) 내비게이션 + 설정. 스크롤해도 고정 */
export async function AppHeader() {
  const t = await getTranslations("common");
  const c = await cookies();
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--card)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 lg:px-6">
        <Link
          href="/"
          className="shrink-0 py-1.5 text-[19px] font-bold tracking-tight whitespace-nowrap text-ink-900"
        >
          {t("appName")}
        </Link>
        <TopNav />
        <PrefsControls
          initialLg={c.get("olpark_lg")?.value === "1"}
          initialDark={c.get("olpark_dark")?.value === "1"}
        />
      </div>
    </header>
  );
}
