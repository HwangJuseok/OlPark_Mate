import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { ContrastSwitch } from "@/components/layout/PrefsControls";
import { Icon } from "@/components/ui/Icon";
import { MORE_TILES } from "@/lib/nav/items";
import { PageTitle } from "@/components/ui/PageTitle";
import { navMeta } from "@/lib/meta";

export const generateMetadata = navMeta("more");

export default async function MorePage() {
  const t = await getTranslations("nav");
  const tm = await getTranslations("more");
  const c = await cookies();
  // 그 화면 크기의 내비게이션에 없는 기능만 보여 준다(F-02): 넓은 화면(lg 이상)은 상단 메뉴에 있는 것을, 좁은 화면은 하단 탭에 있는 것을 숨긴다.
  // 목록은 실제 상단 메뉴·하단 탭 정의(lib/nav/items.ts)에서 계산한다 — 메뉴가 바뀌면 타일도 함께 바뀐다
  const items = MORE_TILES;
  return (
    <>
      <PageTitle title={tm("title")} />
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {items.map((i) => (
          <li key={i.href} className={`${i.inTop ? "lg:hidden" : ""} ${i.inBottom ? "max-lg:hidden" : ""}`.trim() || undefined}>
            <Link
              href={i.href}
              className="card tap flex h-full flex-col items-center gap-2 p-5 text-center font-semibold"
            >
              <Icon name={i.icon} className="h-8 w-8 text-brand-500" />
              {t(i.key)}
            </Link>
          </li>
        ))}
      </ul>
      <section className="card mt-4 p-5" aria-labelledby="settings">
        <h2 id="settings" className="mb-3 text-base font-bold text-ink-900">
          {tm("settings")}
        </h2>
        <ContrastSwitch initial={c.get("olpark_contrast")?.value === "1"} />
      </section>
    </>
  );
}
