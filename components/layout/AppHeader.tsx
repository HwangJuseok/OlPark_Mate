import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { PrefsControls } from "./PrefsControls";
import { TopNav } from "./TopNav";

/** 상단 바: 로고 + (넓은 화면) 내비게이션 + 설정. 스크롤해도 고정 */
export async function AppHeader() {
  const t = await getTranslations("common");
  const c = await cookies();
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--card)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 lg:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden
            className="btn-primary grid h-9 w-9 shrink-0 place-items-center rounded-lg text-sm font-black"
          >
            OP
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-[17px] font-bold tracking-tight text-ink-900">
              {t("appName")}
            </span>
            <span className="muted block truncate text-[12px] lg:hidden xl:block">
              {t("tagline")}
            </span>
          </span>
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
