import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/Card";
import { PageTitle } from "@/components/ui/PageTitle";
import { FixtureNotice, SourceBadge } from "@/components/ui/SourceBadge";
import { crowdForDates } from "@/lib/tools/crowd";
import { monthDays, todayKST, weekday } from "@/lib/time";

export const dynamic = "force-dynamic";

/** 순차(단일 색상, 밝음→어두움) 5단계 — 네이비 램프. 값은 텍스트 라벨로도 제공 */
const RAMP = ["#eef3fa", "#c9d8ee", "#8fb0dc", "#4f7fc0", "#1b4278"];
const step = (s: number) => (s < 30 ? 0 : s < 45 ? 1 : s < 60 ? 2 : s < 75 ? 3 : 4);

const shift = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ month?: string; day?: string }> }) {
  const t = await getTranslations();
  const sp = await searchParams;
  const today = todayKST();
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : today.slice(0, 7);
  const days = monthDays(month);
  const { days: crowd, sources } = await crowdForDates(days);
  const lead = weekday(days[0]);
  const sel = crowd.find((c) => c.date === sp.day) ?? [...crowd].sort((a, b) => b.score - a.score)[0];
  const wd = ["일", "월", "화", "수", "목", "금", "토"];
  return (
    <>
      <PageTitle title={t("calendar.title")} intro={t("calendar.intro")} />
      <Card>
        <div className="mb-2 flex items-center justify-between">
          <Link href={`/calendar?month=${shift(month, -1)}`} className="rounded-lg px-3 py-1 text-lg" aria-label="prev">‹</Link>
          <h2 className="font-bold">{month}</h2>
          <Link href={`/calendar?month=${shift(month, 1)}`} className="rounded-lg px-3 py-1 text-lg" aria-label="next">›</Link>
        </div>
        <div className="grid grid-cols-7 gap-[2px] text-center text-[11px]" role="grid">
          {wd.map((w, i) => (
            <div key={w} className={`muted py-1 ${i === 0 ? "text-bad" : ""}`}>{w}</div>
          ))}
          {Array.from({ length: lead }, (_, i) => <div key={`e${i}`} />)}
          {crowd.map((c) => {
            const s = step(c.score);
            return (
              <Link
                key={c.date}
                href={`/calendar?month=${month}&day=${c.date}`}
                title={`${c.date} · ${c.score} · ${c.events.length}`}
                aria-label={`${c.date} ${t(`home.crowdLevel.${c.level}`)} ${c.score}`}
                className={`flex aspect-square flex-col items-center justify-center rounded-md ${c.date === today ? "ring-2 ring-orange-500" : ""} ${sel?.date === c.date ? "outline-2 outline-navy-900" : ""}`}
                style={{ background: RAMP[s], color: s >= 3 ? "#fff" : "#0b1f3a" }}
              >
                <span className="font-semibold">{Number(c.date.slice(8))}</span>
                <span className="text-[9px] opacity-80">{c.score}</span>
                {c.events.length > 0 && <span className="text-[8px]">●{c.events.length > 1 ? c.events.length : ""}</span>}
              </Link>
            );
          })}
        </div>
        <div className="mt-2 flex items-center gap-1 text-[11px]">
          <span className="muted mr-1">{t("calendar.legend")}</span>
          {RAMP.map((c, i) => <i key={c} className="inline-block h-3 w-6 rounded-sm" style={{ background: c }} title={["<30", "30–44", "45–59", "60–74", "≥75"][i]} />)}
          <span className="muted ml-1">low → high</span>
        </div>
        <SourceBadge sources={sources} />
        <FixtureNotice sources={sources} />
      </Card>
      {sel && (
        <Card className="mt-3" title={`${sel.date} · ${sel.score} (${t(`home.crowdLevel.${sel.level}`)})`} icon="calendar">
          <p className="muted text-xs">
            events +{sel.parts.events} · weekend/holiday +{sel.parts.weekend} · season {sel.parts.season >= 0 ? "+" : ""}{sel.parts.season} (base 20)
          </p>
          <ul className="mt-2 text-sm">
            {sel.events.length ? sel.events.map((e, i) => <li key={i}>• {e.title}</li>) : <li className="muted">{t("home.noEventsToday")}</li>}
          </ul>
          <Link href={`/exit`} className="mt-2 inline-block text-xs text-orange-600 underline">→ {t("nav.exit")}</Link>
        </Card>
      )}
    </>
  );
}
