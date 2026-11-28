import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LocalView } from "@/components/cards/LocalView";
import { Card } from "@/components/ui/Card";
import { Icon, type IconName } from "@/components/ui/Icon";
import { PageTitle } from "@/components/ui/PageTitle";
import { FixtureNotice, SourceBadge } from "@/components/ui/SourceBadge";
import { localSports, LOCAL_TYPES, type LocalType } from "@/lib/tools/local";
import { todayKST } from "@/lib/time";

export const dynamic = "force-dynamic";

const ICON: Record<LocalType, IconName> = { skating: "skate", tennis: "ball", pool: "swim", center: "people", soccer: "ball", course: "music", library: "book", nearby: "search" };

export default async function LocalPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const t = await getTranslations("local");
  const sp = await searchParams;
  const m = Number(todayKST().slice(5, 7));
  const winter = m === 12 || m <= 2;
  // 겨울 시즌엔 스케이트장을 첫 탭으로 강조
  const order: LocalType[] = winter ? ["skating", ...LOCAL_TYPES.filter((x) => x !== "skating")] : [...LOCAL_TYPES];
  const tab = (LOCAL_TYPES as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as LocalType) : winter ? "skating" : "center";
  const { data, sources } = await localSports(tab, sp.q);
  return (
    <>
      <PageTitle title={t("title")} intro={t("intro")} />
      <nav className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1" aria-label={t("title")}>
        {order.map((k) => (
          <Link key={k} href={`/local?tab=${k}`} aria-current={k === tab ? "page" : undefined} className={`chip shrink-0 px-3 py-1.5 text-sm ${k === tab ? "border-transparent btn-primary" : ""}`}>
            <Icon name={ICON[k]} className="h-4 w-4" /> {t(k)}
            {k === "skating" && winter ? " ❄" : ""}
          </Link>
        ))}
      </nav>
      {(tab === "pool" || tab === "center" || tab === "library") && (
        <form className="mb-3 flex gap-2">
          <input type="hidden" name="tab" value={tab} />
          <input name="q" defaultValue={sp.q} placeholder={tab === "library" ? t("searchBooks") : t("searchCourses")} className="min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm" />
          <button className="btn-primary rounded-lg px-4 text-sm">🔍</button>
        </form>
      )}
      <Card title={t(tab)} icon={ICON[tab]}>
        <LocalView data={data} limit={20} />
        {data.courseSports && data.courseSports.length > 0 && (
          <p className="mt-2 flex flex-wrap gap-1">
            {data.courseSports.map((s) => (
              <Link key={s} href={`/local?tab=${tab}&q=${encodeURIComponent(s)}`} className="chip text-xs">
                {s}
              </Link>
            ))}
          </p>
        )}
        <SourceBadge sources={sources} />
        <FixtureNotice sources={sources} />
      </Card>
    </>
  );
}
