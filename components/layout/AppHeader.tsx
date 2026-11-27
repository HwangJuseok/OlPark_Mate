import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { PrefsControls } from "./PrefsControls";

/** 상단 바: 밝은 면 + 브랜드 로고(초록 정사각형) + 이름. 스크롤해도 고정 */
export async function AppHeader() {
  const t = await getTranslations("common");
  const c = await cookies();
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--card)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2.5">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden className="btn-primary grid h-9 w-9 shrink-0 place-items-center rounded-lg text-sm font-black">
            OP
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-[17px] font-bold tracking-tight text-ink-900">{t("appName")}</span>
            <span className="muted block truncate text-[12px]">{t("tagline")}</span>
          </span>
        </Link>
        <PrefsControls initialLg={c.get("olpark_lg")?.value === "1"} initialHc={c.get("olpark_hc")?.value === "1"} />
      </div>
    </header>
  );
}
