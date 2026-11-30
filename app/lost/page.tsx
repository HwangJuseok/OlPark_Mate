import { getLocale, getTranslations } from "next-intl/server";
import { LostEntries } from "@/components/cards/Cards";
import { Card } from "@/components/ui/Card";
import { PageTitle } from "@/components/ui/PageTitle";
import { FixtureNotice, SourceBadge } from "@/components/ui/SourceBadge";
import type { LostEntry } from "@/lib/data/lostParse";
import type { LostItem } from "@/lib/data/types";
import { searchLostItems } from "@/lib/tools/lost";
import { groupLostEntries, lostSummary } from "@/lib/data/lostStatus";
import { adapters } from "@/lib/data";
import { newestLostDate } from "@/lib/data/lostDates";
import { todayKST } from "@/lib/time";
import type { Lang } from "@/lib/tools/types";
import { navMeta } from "@/lib/meta";

export const generateMetadata = navMeta("lost");

export const dynamic = "force-dynamic";

/** search_lost_items 가 돌려주는 물건 수 상한(lib/tools/lost.ts slice(0, 100)) */
const LOST_ENTRY_CAP = 100;
/** 한국체육산업개발 누리집 유실물센터 게시판(2026-11-30 확인: 300건, 최신 2026-11-18) */
export const LOST_BOARD_URL = "https://www.ksponco.or.kr/olympicpark/menu.es?mid=a20711020100";

/** 유실물: 공고 본문의 습득물 표를 물건 단위로 펼쳐 보여 주고, 표가 없는 공고(이관 안내 등)는 아래에 접어 둔다 */
export default async function LostPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; from?: string }>;
}) {
  const t = await getTranslations("lost");
  const lang = (await getLocale()) as Lang;
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 60);
  const r = await searchLostItems.run({
    query: q,
    date_from: sp.from || undefined,
    lang,
  });
  const d = r.data as {
    keywords: string[];
    items: LostItem[];
    entries: LostEntry[];
    notices: LostItem[];
    total: number;
  };
  // 원천 데이터의 가장 최근 공고 날짜(전체 공고 기준, D-077). 같은 요청의 메모리 캐시라 추가 호출은 없다
  const latest = newestLostDate((await adapters.lostItems.load()).items);
  return (
    <>
      <PageTitle title={t("title")} intro={t("intro")} />
      <Card>
        <form className="flex flex-wrap gap-2" role="search">
          <label htmlFor="q" className="sr-only">
            {t("placeholder")}
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder={t("placeholder")}
            className="min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 py-2"
          />
          <label htmlFor="from" className="sr-only">
            {t("from")}
          </label>
          <input
            id="from"
            name="from"
            type="date"
            defaultValue={sp.from}
            className="rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-2 text-sm"
            title={t("from")}
          />
          <button
            className="btn-primary rounded-lg px-4"
            aria-label={t("placeholder")}
          >
            🔍
          </button>
        </form>
        {q && d.keywords.length > 0 && (
          <p className="muted mt-2 text-xs">
            {t("translated", { q: d.keywords.join(", ") })}
          </p>
        )}
      </Card>

      <Card
        className="mt-3"
        // 도구는 물건을 최신순 100개까지 돌려준다(응답 불변). 상한에 닿았으면 '최근 100개 중'으로 적는다(D-078: 유실물 294건 공고 → 물건 397건)
        title={t(d.entries.length >= LOST_ENTRY_CAP ? "entriesSummaryCapped" : "entriesSummary", lostSummary(groupLostEntries(d.entries), Date.parse(`${todayKST()}T12:00:00+09:00`)))}
        icon="bag"
      >
        <p className="muted mb-1 text-xs">
          {latest ? t("latestPost", { date: latest }) : t("latestUnknown")} ·{" "}
          <a href={LOST_BOARD_URL} target="_blank" rel="noreferrer" className="-my-1 inline-block py-1 underline underline-offset-2">
            {t("boardLink")}
          </a>
        </p>
        <p className="muted mb-2 text-xs">{t("keptNote")}</p>
        <LostEntries entries={d.entries} />
        <p className="muted mt-3 text-xs">
          {t("privacy")} · {t("contact")}
        </p>
        <SourceBadge sources={r.sources} />
        <FixtureNotice sources={r.sources} />
      </Card>

      {d.notices.length > 0 && (
        <Card className="mt-3" title={t("notices")} icon="info">
          <ul className="space-y-2">
            {d.notices.map((n) => (
              <li key={n.id}>
                <details className="rounded-xl bg-ink-50 px-3 py-2 text-sm">
                  <summary className="cursor-pointer font-semibold text-ink-900">
                    {n.item}{" "}
                    <span className="muted text-xs font-normal">
                      · {n.foundDate}
                    </span>
                  </summary>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-800">
                    {n.detail}
                  </p>
                </details>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
