import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { LogoMark } from "@/components/ui/LogoMark";
import { PrefsControls } from "./PrefsControls";
import { TopNav } from "./TopNav";

/** 상단 바: 로고(O·P 두 그루) + 서비스 이름(소개 문구 없음) + (넓은 화면) 내비게이션 + 설정. 스크롤해도 고정 */
export async function AppHeader() {
  const t = await getTranslations("common");
  const c = await cookies();
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--card)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 lg:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 py-1.5 text-[19px] font-bold tracking-tight whitespace-nowrap text-ink-900"
        >
          <LogoMark className="h-7 w-7" />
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
