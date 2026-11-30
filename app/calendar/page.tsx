import { isRealDate, isRealMonth } from "@/lib/tools/args";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { EventSummaryList } from "@/components/events/EventSummaryList";
import { Card } from "@/components/ui/Card";
import { PageTitle } from "@/components/ui/PageTitle";
import { FixtureNotice, SourceBadge } from "@/components/ui/SourceBadge";
import { crowdForDates } from "@/lib/tools/crowd";
import { listEvents } from "@/lib/tools/events";
import type { Lang } from "@/lib/tools/types";
import { monthDays, todayKST, weekday } from "@/lib/time";
import { navMeta } from "@/lib/meta";

export const generateMetadata = navMeta("calendar");

export const dynamic = "force-dynamic";

/** 순차(단일 색상, 밝음→어두움) 5단계 — 초록 램프. 값은 텍스트 라벨로도 제공 */
const RAMP = [0, 1, 2, 3, 4].map((i) => `var(--heat-${i})`); // 라이트·다크 값은 globals.css
const step = (s: number) =>
  s < 30 ? 0 : s < 45 ? 1 : s < 60 ? 2 : s < 75 ? 3 : 4;

const shift = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; day?: string }>;
}) {
  const t = await getTranslations();
  const sp = await searchParams;
  const today = todayKST();
  const month = isRealMonth(sp.month ?? "") // 2026-13 같은 없는 달은 이번 달로(전에는 오류 화면, 최종 점검 2-2)
    ? sp.month!
    : today.slice(0, 7);
  const days = monthDays(month);
  const lang = (await getLocale()) as Lang;
  // 날짜가 주소에 있으면 그날 공연 상세를 붐빔 계산과 동시에 시작한다(없으면 가장 붐비는 날을 알아야 하므로 뒤에)
  const pickedP = isRealDate(sp.day ?? "") ? listEvents(sp.day!, sp.day!, lang) : null; // 없는 날짜(2099-12-40)는 조회하지 않는다
  const { days: crowd, sources } = await crowdForDates(days);
  const lead = weekday(days[0]);
  const sel =
    crowd.find((c) => c.date === sp.day) ??
    [...crowd].sort((a, b) => b.score - a.score)[0];
  // 요일 머리글: 언어에 맞게(2023-01-01 = 일요일부터)
  const wdFmt = new Intl.DateTimeFormat(lang, {
    weekday: "short",
    timeZone: "UTC",
  });
  const wd = Array.from({ length: 7 }, (_, i) =>
    wdFmt.format(new Date(Date.UTC(2023, 0, 1 + i))),
  );
  // 고른 날의 공연 상세(포스터·시각·가격·예매처) — 누르면 요약 창. 상세가 없는 항목(제목만)은 그대로 보여 준다
  const dayEvents = sel
    ? (await (pickedP && sel.date === sp.day ? pickedP : listEvents(sel.date, sel.date, lang))).data.events
    : [];
  const norm = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const titlesOnly = (sel?.events ?? [])
    .filter(
      (c) =>
        !dayEvents.some(
          (d) =>
            (c.venue && d.venue === c.venue) ||
            norm(d.title).includes(norm(c.title).slice(0, 12)) ||
            norm(c.title).includes(norm(d.title).slice(0, 12)),
        ),
    )
    .map((c) => c.title);
  return (
    <>
      <PageTitle title={t("calendar.title")} intro={t("calendar.intro")} />
      <Card>
        {/* 월 이동: 토스식 둥근 버튼 + 큰 월 제목 */}
        <div className="mb-4 flex items-center justify-between">
          <Link
            href={`/calendar?month=${shift(month, -1)}`}
            className="grid h-10 w-10 place-items-center rounded-full bg-ink-50 text-xl text-ink-800 hover:bg-ink-100"
            aria-label="prev"
          >
            ‹
          </Link>
          <h2 className="text-xl font-bold tracking-tight text-ink-900">
            {t("calendar.monthTitle", {
              y: Number(month.slice(0, 4)),
              m: Number(month.slice(5, 7)),
            })}
          </h2>
          <Link
            href={`/calendar?month=${shift(month, 1)}`}
            className="grid h-10 w-10 place-items-center rounded-full bg-ink-50 text-xl text-ink-800 hover:bg-ink-100"
            aria-label="next"
          >
            ›
          </Link>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center sm:gap-2">
          {wd.map((w, i) => (
            <div
              key={w}
              className={`pb-1 text-xs font-semibold ${i === 0 ? "text-bad" : "text-ink-600"}`}
            >
              {w}
            </div>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <div key={`e${i}`} />
          ))}
          {crowd.map((c) => {
            const s = step(c.score);
            const isToday = c.date === today;
            const isSel = sel?.date === c.date;
            return (
              <Link
                key={c.date}
                prefetch={false}
                href={`/calendar?month=${month}&day=${c.date}`}
                title={`${c.date} · ${c.score} · ${c.events.length}`}
                aria-label={`${c.date} ${t(`home.crowdLevel.${c.level}`)} ${c.score}${isToday ? ` · ${t("calendar.today")}` : ""}`}
                aria-current={isSel ? "date" : undefined}
                className={`flex aspect-square flex-col items-center justify-center gap-0.5 rounded-2xl transition-transform hover:scale-[1.03] sm:rounded-[20px] ${isSel ? "ring-[3px] ring-ink-900 ring-offset-2 ring-offset-[var(--card)]" : isToday ? "ring-[3px] ring-brand-500 ring-offset-2 ring-offset-[var(--card)]" : ""}`}
                style={{
                  background: `var(--heat-${s})`,
                  color: `var(--heat-fg-${s})`,
                }}
              >
                <span className="text-sm leading-none font-bold sm:text-lg">
                  {Number(c.date.slice(8))}
                </span>
                {isToday && <span className="text-2xs leading-none font-semibold">{t("calendar.today")}</span>}
                {c.events.length > 0 && (
                  <span className="mt-0.5 text-2xs leading-4 font-semibold sm:text-xs">
                    <span className="sm:hidden">●{c.events.length}</span>
                    <span className="hidden sm:inline">
                      {t("calendar.events", { n: c.events.length })}
                    </span>
                  </span>
                )}
              </Link>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="muted">{t("calendar.legend")}</span>
          <span className="flex items-center gap-1.5">
            {RAMP.map((c, i) => (
              <i
                key={i}
                className="inline-block h-3.5 w-3.5 rounded-full"
                style={{ background: c }}
                title={["<30", "30–44", "45–59", "60–74", "≥75"][i]}
              />
            ))}
          </span>
          <span className="muted">{t("calendar.range")}</span>
        </div>
        <SourceBadge sources={sources} />
        <FixtureNotice sources={sources} />
      </Card>
      {sel && (
        <Card
          className="mt-3"
          title={t("calendar.dayTitle", {
            m: Number(sel.date.slice(5, 7)),
            d: Number(sel.date.slice(8)),
          })}
          icon="calendar"
        >
          <div className="flex items-center gap-2">
            <span className="text-2xl leading-tight font-bold text-ink-900">
              {sel.score}
            </span>
            <span
              className={`pill ${sel.level === "high" ? "pill-bad" : sel.level === "mid" ? "pill-warn" : "pill-ok"}`}
            >
              {t(`home.crowdLevel.${sel.level}`)}
            </span>
          </div>
          <p className="muted mt-1 text-xs">
            {t("calendar.parts", {
              e: sel.parts.events,
              w: sel.parts.weekend,
              s: `${sel.parts.season >= 0 ? "+" : ""}${sel.parts.season}`,
            })}
          </p>
          <div className="mt-3">
            {dayEvents.length || titlesOnly.length ? (
              <EventSummaryList
                events={dayEvents}
                titlesOnly={titlesOnly}
                date={sel?.date}
              />
            ) : (
              <p className="muted text-sm">{t("home.noEventsToday")}</p>
            )}
          </div>
          <Link
            href={`/exit`}
            className="mt-3 inline-block text-sm font-semibold text-brand-600"
          >
            {t("nav.exit")} ›
          </Link>
        </Card>
      )}
    </>
  );
}
