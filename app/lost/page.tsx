import { Icon } from "@/components/ui/Icon";
import { isRealDate } from "@/lib/tools/args";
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
import { LOST_BOARD_URL, POLICE_LOST_URL, VENUE_LOST_URL } from "@/lib/data/lostLinks";
import { buildTransfers, isTransferNotice, latestTransfer } from "@/lib/data/lostTransfer";
import { todayKST } from "@/lib/time";
import type { Lang } from "@/lib/tools/types";
import { navMeta } from "@/lib/meta";

export const generateMetadata = navMeta("lost");

export const dynamic = "force-dynamic";

/** search_lost_items 가 돌려주는 물건 수 상한(lib/tools/lost.ts slice(0, 100)) */
const LOST_ENTRY_CAP = 100;
/** 처음 보이는 물건 수, '더 보기'로 펼치는 단위 */
const LOST_PAGE_SIZE = 10;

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
    date_from: sp.from && isRealDate(sp.from) ? sp.from : undefined, // 없는 날짜는 거르지 않는다
    lang,
  });
  const d = r.data as {
    keywords: string[];
    items: LostItem[];
    entries: LostEntry[];
    notices: LostItem[];
    total: number;
  };
  // 전체 공고 기준(검색어와 무관): 가장 최근 습득물 공고 날짜(이관 안내 제외)와 이관 기록(D-077·D-080). 같은 요청의 메모리 캐시라 추가 호출은 없다
  const all = (await adapters.lostItems.load()).items;
  const latest = newestLostDate(all);
  const transfers = buildTransfers(all);
  const lastTransfer = latestTransfer(transfers);
  const policeName = (name: string) => t(name === "송파경찰서" ? "policeSongpa" : "policeGeneric");
  const nowMs = Date.parse(`${todayKST()}T12:00:00+09:00`);
  const linkCls = "-my-1 inline-block py-1 underline underline-offset-2";
  const otherNotices = d.notices.filter((n) => !isTransferNotice(n.item));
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
            className="btn-primary grid min-h-11 min-w-11 place-items-center rounded-lg px-3"
            aria-label={t("placeholder")}
          >
            <Icon name="search" className="h-5 w-5" />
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
        // 도구는 물건을 최신순 100개까지 돌려준다. 상한에 닿았으면 '최근 100개 중'으로 적는다(D-078). 상태별 개수는 공고의 이관 안내로 판정(D-080)
        title={t(d.entries.length >= LOST_ENTRY_CAP ? "entriesSummaryCapped" : "entriesSummary", lostSummary(groupLostEntries(d.entries), transfers, nowMs))}
        icon="bag"
      >
        <LostEntries key={`${q}|${sp.from ?? ""}`} entries={d.entries} transfers={transfers} pageSize={LOST_PAGE_SIZE} />
        {d.entries.length === 0 && <p className="muted text-sm">{t("empty")}</p>}
        {/* 안내(최근 공고·이관·공연장 분실물·상태 판정 설명)는 목록 아래에 둔다 — 위에는 요약 한 줄(카드 제목)만(F-01) */}
        <ul className="muted mt-4 space-y-0.5 border-t border-[var(--line)] pt-3 text-xs">
          <li>
            {latest ? t("latestPost", { date: latest }) : t("latestUnknown")} ·{" "}
            <a href={LOST_BOARD_URL} target="_blank" rel="noreferrer" className={linkCls}>
              {t("boardLink")}
            </a>
          </li>
          {lastTransfer && (
            <li>
              {t("latestTransfer", { from: lastTransfer.from, to: lastTransfer.to, date: lastTransfer.on, police: policeName(lastTransfer.police) })} ·{" "}
              <a href={POLICE_LOST_URL} target="_blank" rel="noreferrer" className={linkCls}>
                {t("policeLink")}
              </a>
            </li>
          )}
          <li>
            <a href={VENUE_LOST_URL} target="_blank" rel="noreferrer" className={linkCls}>
              {t("venueLost")}
            </a>
          </li>
          <li>{t("keptNote")}</li>
          {d.entries.length >= LOST_ENTRY_CAP && <li>{t("cappedNote")}</li>}
        </ul>
        <p className="muted mt-3 text-xs">
          {t("privacy")} · {t("contact")}
        </p>
        <SourceBadge sources={r.sources} />
        <FixtureNotice sources={r.sources} />
      </Card>

      {(otherNotices.length > 0 || transfers.length > 0) && (
        <Card className="mt-3" title={t("notices")} icon="info">
          {transfers.length > 0 && (
            <details className="mb-2 rounded-xl bg-ink-50 px-3 py-2 text-sm">
              <summary className="cursor-pointer font-semibold text-ink-900">{t("transferLog", { n: transfers.length })}</summary>
              <ul className="mt-1.5 space-y-0.5 text-xs leading-relaxed text-ink-800">
                {[...transfers].reverse().map((x) => (
                  <li key={`${x.to}-${x.on}`}>{t("transferRow", { from: x.from, to: x.to, date: x.on, police: policeName(x.police) })}</li>
                ))}
              </ul>
            </details>
          )}
          <ul className="space-y-2">
            {otherNotices.map((n) => (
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
