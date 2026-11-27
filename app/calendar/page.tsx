import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/Card";
import { PageTitle } from "@/components/ui/PageTitle";
import { FixtureNotice, SourceBadge } from "@/components/ui/SourceBadge";
import { crowdForDates } from "@/lib/tools/crowd";
import { monthDays, todayKST, weekday } from "@/lib/time";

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
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "")
    ? sp.month!
    : today.slice(0, 7);
  const days = monthDays(month);
  const { days: crowd, sources } = await crowdForDates(days);
  const lead = weekday(days[0]);
  const sel =
    crowd.find((c) => c.date === sp.day) ??
    [...crowd].sort((a, b) => b.score - a.score)[0];
  const wd = ["일", "월", "화", "수", "목", "금", "토"];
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
          <h2 className="text-[20px] font-bold tracking-tight text-ink-900">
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
              className={`pb-1 text-[13px] font-semibold ${i === 0 ? "text-bad" : "text-ink-600"}`}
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
                href={`/calendar?month=${month}&day=${c.date}`}
                title={`${c.date} · ${c.score} · ${c.events.length}`}
                aria-label={`${c.date} ${t(`home.crowdLevel.${c.level}`)} ${c.score}`}
                aria-current={isSel ? "date" : undefined}
                className={`flex aspect-square flex-col items-center justify-center gap-0.5 rounded-2xl transition-transform hover:scale-[1.03] sm:rounded-[20px] ${isSel ? "ring-[3px] ring-ink-900 ring-offset-2 ring-offset-[var(--card)]" : isToday ? "ring-[3px] ring-brand-500 ring-offset-2 ring-offset-[var(--card)]" : ""}`}
                style={{
                  background: `var(--heat-${s})`,
                  color: `var(--heat-fg-${s})`,
                }}
              >
                <span className="text-[15px] leading-none font-bold sm:text-[19px]">
                  {Number(c.date.slice(8))}
                </span>
                <span className="text-[11px] leading-none font-semibold sm:text-[13px]">
                  {c.score}
                </span>
                {c.events.length > 0 && (
                  <span className="mt-0.5 rounded-full bg-[var(--card)] px-1.5 text-[10px] leading-4 font-semibold text-ink-900 sm:text-[11px]">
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
            <span className="text-[26px] leading-tight font-bold text-ink-900">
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
          <ul className="mt-3 space-y-1.5">
            {sel.events.length ? (
              sel.events.map((e, i) => (
                <li
                  key={i}
                  className="rounded-xl bg-ink-50 px-3 py-2 text-sm font-medium text-ink-900"
                >
                  {e.title}
                </li>
              ))
            ) : (
              <li className="muted text-sm">{t("home.noEventsToday")}</li>
            )}
          </ul>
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
