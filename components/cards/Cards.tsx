"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";
import type { LostEntry } from "@/lib/data/lostParse";
import type { FaqItem, LostItem } from "@/lib/data/types";
import type { WeatherDay, WeatherHour } from "@/lib/data/weather";
import type { CrowdDay } from "@/lib/tools/crowd";
import type { EventsData } from "@/lib/tools/events";
import type { ParkingData } from "@/lib/tools/parking";

export const LEVEL_COLOR = {
  smooth: "bg-ok",
  busy: "bg-warn",
  full: "bg-bad",
} as const;
export const CROWD_COLOR = {
  low: "text-ok",
  mid: "text-warn",
  high: "text-bad",
} as const;
const LEVEL_PILL = {
  smooth: "pill-ok",
  busy: "pill-warn",
  full: "pill-bad",
} as const;
const CROWD_PILL = {
  low: "pill-ok",
  mid: "pill-warn",
  high: "pill-bad",
} as const;
const LEVEL_ORDER = ["full", "busy", "smooth"] as const;

export function EventList({
  data,
  limit = 4,
  showRecent = true,
  hideEmptyNote = false,
}: {
  data: EventsData;
  limit?: number;
  showRecent?: boolean;
  hideEmptyNote?: boolean;
}) {
  const t = useTranslations("home");
  const tc = useTranslations("common");
  const list = data.events.length ? data.events : showRecent ? data.recent : [];
  return (
    <div>
      {!data.events.length && !hideEmptyNote && (
        <p className="muted mb-2 text-sm">{t("noEventsToday")}</p>
      )}
      {!data.events.length && showRecent && list.length > 0 && (
        <p className="mb-1.5 text-xs font-semibold text-ink-700">
          {t("recent")}
        </p>
      )}
      <ul className="space-y-3">
        {list.slice(0, limit).map((e) => (
          <li key={e.id} className="flex gap-3">
            {e.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={e.imageUrl}
                alt=""
                loading="lazy"
                className="h-16 w-12 shrink-0 rounded-lg bg-ink-100 object-cover"
              />
            ) : (
              <div className="grid h-16 w-12 shrink-0 place-items-center rounded-lg bg-ink-50 text-ink-600">
                <Icon name="music" />
              </div>
            )}
            <div className="min-w-0">
              <Link
                href={`/events/${encodeURIComponent(e.id)}`}
                className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink-900 underline-offset-2 hover:underline"
              >
                {e.title}
              </Link>
              <p className="muted mt-0.5 text-xs">
                {e.startDate}
                {e.endDate && e.endDate !== e.startDate
                  ? ` ~ ${e.endDate}`
                  : ""}
                {e.venueName
                  ? ` · ${e.venueName}${e.venueInferred ? "*" : ""}`
                  : ""}
              </p>
              {e.url && (
                <a
                  href={e.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-brand-600"
                >
                  {tc("detail")} ›
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
      {list.some((e) => e.venueInferred) && (
        <p className="muted mt-2 text-[11px]">{t("venueInferred")}</p>
      )}
    </div>
  );
}

/** 주차 현황: 큰 숫자 → 한 줄 상태 → 3칸 단계 막대 → (펼치면) 계산 방법 → 구역별 혼잡도(상태별로 묶음) */
export function ParkingView({ data }: { data: ParkingData }) {
  const t = useTranslations("home");
  const tc = useTranslations("common");
  const lv = data.level;
  const cap = (data.capacityEst ?? 0).toLocaleString();
  const zonesTypical = data.zones.some((z) => z.typicalLevel);
  const groups = LEVEL_ORDER.map((level) => ({
    level,
    zones: data.zones.filter((z) => (z.typicalLevel ?? z.lastLevel) === level),
  })).filter((g) => g.zones.length);
  return (
    <div>
      <p className="text-[26px] font-bold leading-tight text-ink-900">
        {data.liveTotal !== null
          ? tc("parkingNow", { n: data.liveTotal.toLocaleString() })
          : "—"}
      </p>
      <p className="muted text-xs">{t("parkingZones")}</p>

      {data.occupancyPct !== undefined && lv && (
        <div className="mt-3 rounded-xl bg-ink-50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`pill ${LEVEL_PILL[lv]}`}>
              {tc(`level.${lv}`)}
            </span>
            <span className="text-sm font-semibold text-ink-900">
              {tc(`parkingMsg.${lv}`)}
            </span>
          </div>
          {/* 3단계 막대: 지금 단계만 색칠 */}
          <div
            className="mt-2.5 grid grid-cols-3 gap-1"
            role="meter"
            aria-label={tc("estOccupancy")}
            aria-valuenow={data.occupancyPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuetext={tc(`level.${lv}`)}
          >
            {(["smooth", "busy", "full"] as const).map((k) => (
              <div key={k}>
                <div
                  className={`h-2 rounded-full ${k === lv ? LEVEL_COLOR[k] : "bg-ink-100"}`}
                />
                <p
                  className={`mt-1 text-center text-[11px] ${k === lv ? "font-bold text-ink-900" : "muted"}`}
                >
                  {tc(`level.${k}`)}
                </p>
              </div>
            ))}
          </div>
          <p className="muted mt-1.5 text-xs">
            {tc("parkingScale", { cap, pct: data.occupancyPct })}{" "}
            <span className="chip !py-0 text-[10px]">{tc("estimate")}</span>
          </p>
          <details className="mt-1.5 text-xs">
            <summary className="cursor-pointer font-medium text-brand-600">
              {tc("howCalc")}
            </summary>
            <p className="muted mt-1 leading-relaxed">
              {tc("occupancyHow", {
                cap,
                busy: data.thresholds?.busyPct ?? 0,
                full: data.thresholds?.fullPct ?? 0,
              })}
            </p>
          </details>
        </div>
      )}
      {data.state && data.state !== "ok" && (
        <p className="pill-warn mt-2 rounded-lg px-2.5 py-1.5 text-xs">
          {data.state === "maintenance" ? tc("maintenance") : tc("lastValue")} ·{" "}
          {data.observedAt?.slice(11, 16)} UTC
        </p>
      )}

      {groups.length > 0 && (
        <div className="mt-4">
          <p className="text-sm font-bold text-ink-900">{tc("zonesTitle")}</p>
          <p className="muted text-xs">
            {zonesTypical
              ? tc("zonesTypical", { day: tc(data.dayType), hour: data.hour })
              : tc("zonesLast")}
          </p>
          <ul className="mt-2 space-y-2">
            {groups.map((g) => (
              <li key={g.level} className="flex items-start gap-2">
                <span
                  className={`pill mt-0.5 w-12 shrink-0 justify-center ${LEVEL_PILL[g.level]}`}
                >
                  {tc(`level.${g.level}`)}
                </span>
                <div className="flex min-w-0 flex-wrap gap-1">
                  {g.zones.map((z) => (
                    <span
                      key={z.zone}
                      className="rounded-md bg-ink-50 px-2 py-0.5 text-[13px] font-semibold text-ink-800"
                    >
                      {z.zone}
                      {!z.typicalLevel && (
                        <span className="muted ml-1 text-[11px] font-normal">
                          {z.lastDate.slice(5).replace("-", "/")}
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <p className="muted mt-2 text-[11px]">
            {tc("recordRange", {
              from: data.recordRange.from,
              to: data.recordRange.to,
              days: data.recordRange.days,
            })}
          </p>
        </div>
      )}
    </div>
  );
}

const SKY_ICON = {
  clear: "sun",
  cloudy: "cloud",
  rain: "rain",
  snow: "rain",
} as const;

export function WeatherView({
  now,
  day,
  hours,
  days,
}: {
  now?: { temp?: number; sky: WeatherDay["sky"] };
  day?: WeatherDay;
  hours?: WeatherHour[];
  days?: WeatherDay[];
}) {
  const t = useTranslations("home");
  const locale = useLocale();
  const wd = (d: string) =>
    new Intl.DateTimeFormat(locale, {
      weekday: "short",
      timeZone: "UTC",
    }).format(new Date(`${d}T00:00:00Z`));
  if (!day && !now) return <p className="muted text-sm">—</p>;
  return (
    <div>
      <div className="flex items-center gap-3">
        <Icon
          name={SKY_ICON[(now?.sky ?? day?.sky) || "cloudy"]}
          className="h-10 w-10 text-brand-500"
        />
        <div>
          <p className="text-[26px] font-bold leading-tight text-ink-900">
            {now?.temp !== undefined
              ? `${Math.round(now.temp)}°C`
              : `${day?.tMax ?? "-"}°C`}
          </p>
          {day && (
            <p className="muted text-xs">
              {Math.round(day.tMin ?? 0)}° / {Math.round(day.tMax ?? 0)}° · ☂{" "}
              {day.rainProb ?? "-"}%
            </p>
          )}
        </div>
      </div>
      {hours && hours.length > 0 && (
        <div
          className="mt-3 flex gap-2 overflow-x-auto pb-1 text-center text-[12px]"
          tabIndex={0}
          role="region"
          aria-label={t("hourly")}
        >
          {hours
            .filter((_, i) => i % 3 === 0)
            .map((h) => (
              <div
                key={h.time}
                className="min-w-12 rounded-lg bg-ink-50 px-1.5 py-1"
              >
                <div className="muted">
                  {t("hourLabel", { h: Number(h.time.slice(11, 13)) })}
                </div>
                <div className="font-semibold text-ink-900">
                  {h.temp !== undefined ? Math.round(h.temp) : "-"}°
                </div>
                <div className="text-[11px] text-ink-700">
                  ☂{h.rainProb ?? 0}%
                </div>
              </div>
            ))}
        </div>
      )}
      {days && days.length > 0 && (
        <div className="mt-3">
          <p className="muted mb-1 text-xs">{t("nextDays")}</p>
          <ul className="divide-y divide-[var(--line)]">
            {days.map((d) => (
              <li
                key={d.date}
                className="flex items-center gap-2 py-1.5 text-[13px]"
              >
                <span className="w-16 shrink-0 font-semibold text-ink-800">
                  {d.date.slice(5).replace("-", "/")} ({wd(d.date)})
                </span>
                <Icon
                  name={SKY_ICON[d.sky || "cloudy"]}
                  className="h-4 w-4 shrink-0 text-brand-500"
                />
                <span className="text-ink-900">
                  {d.tMin !== undefined ? Math.round(d.tMin) : "-"}° /{" "}
                  {d.tMax !== undefined ? Math.round(d.tMax) : "-"}°
                </span>
                <span className="ml-auto text-ink-700">
                  ☂ {d.rainProb ?? "-"}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function CrowdGauge({ day }: { day: CrowdDay }) {
  const t = useTranslations("home");
  return (
    <div>
      <p className="muted text-xs">{t("crowdToday")}</p>
      <div className="mt-0.5 flex items-center gap-2">
        <span
          className={`text-[26px] font-bold leading-tight ${CROWD_COLOR[day.level]}`}
        >
          {day.score}
        </span>
        <span className={`pill ${CROWD_PILL[day.level]}`}>
          {t(`crowdLevel.${day.level}`)}
        </span>
      </div>
      <div
        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-ink-100"
        role="meter"
        aria-label={t("crowdLevel." + day.level)}
        aria-valuenow={day.score}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full ${day.level === "low" ? "bg-ok" : day.level === "mid" ? "bg-warn" : "bg-bad"}`}
          style={{ width: `${Math.max(4, day.score)}%` }}
        />
      </div>
      <p className="muted mt-1 text-[11px]">
        {t("crowdParts", {
          e: day.parts.events,
          w: day.parts.weekend,
          s: `${day.parts.season >= 0 ? "+" : ""}${day.parts.season}`,
        })}
      </p>
      <Link
        href="/calendar"
        className="mt-1 inline-block text-xs font-medium text-brand-600"
      >
        {t("toCalendar")} ›
      </Link>
    </div>
  );
}

export function LostList({ items }: { items: LostItem[] }) {
  return (
    <ul className="divide-y divide-[var(--line)]">
      {items.map((i) => (
        <li
          key={i.id}
          className="flex items-center justify-between gap-2 py-2 text-sm"
        >
          <span className="font-semibold text-ink-900">{i.item}</span>
          <span className="muted truncate text-xs">
            {i.foundDate} · {i.park} · {i.place}
          </span>
          {i.status && <span className="chip shrink-0">{i.status}</span>}
        </li>
      ))}
    </ul>
  );
}

/** 유실물: 공고 본문의 표를 물건 단위로 — 넓은 화면은 표, 좁은 화면은 한 줄 카드 */
export function LostEntries({ entries, compact = false }: { entries: LostEntry[]; compact?: boolean }) {
  const t = useTranslations("lost");
  if (!entries.length) return null;
  return (
    <div>
      <table className={`w-full text-left text-sm ${compact ? "hidden" : "hidden md:table"}`}>
        <thead>
          <tr className="muted border-b border-[var(--line)] text-xs">
            <th className="py-2 pr-3 font-semibold">{t("colDate")}</th>
            <th className="py-2 pr-3 font-semibold">{t("colItem")}</th>
            <th className="py-2 pr-3 font-semibold">{t("colPlace")}</th>
            <th className="py-2 pr-3 font-semibold">{t("colHow")}</th>
            <th className="py-2 font-semibold">{t("colCenter")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--line)]">
          {entries.map((e, i) => (
            <tr key={i} className="align-top">
              <td className="py-2 pr-3 whitespace-nowrap text-ink-700">{e.date}</td>
              <td className="py-2 pr-3 font-semibold text-ink-900">
                {e.item}
                {e.qty && e.qty > 1 ? <span className="muted font-normal"> ×{e.qty}</span> : null}
                {e.contacted && <span className="pill pill-ok ml-1.5 !py-0 !text-[11px]">{t("contacted")}</span>}
              </td>
              <td className="py-2 pr-3 text-ink-800">{e.place ?? "—"}</td>
              <td className="muted py-2 pr-3 text-xs">{e.how ?? "—"}</td>
              <td className="py-2 text-xs whitespace-nowrap text-ink-700">{e.center ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className={`divide-y divide-[var(--line)] ${compact ? "" : "md:hidden"}`}>
        {entries.map((e, i) => (
          <li key={i} className="py-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-ink-900">
                {e.item}
                {e.qty && e.qty > 1 ? <span className="muted font-normal"> ×{e.qty}</span> : null}
              </span>
              {e.contacted && <span className="pill pill-ok !py-0 !text-[11px]">{t("contacted")}</span>}
              <span className="muted ml-auto text-xs">{e.date}</span>
            </div>
            <p className="mt-0.5 text-[13px] text-ink-800">
              {e.place ?? "—"}
              {e.center ? <span className="muted"> · {e.center}</span> : null}
            </p>
            {e.how && <p className="muted text-xs">{e.how}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function FaqList({ items }: { items: FaqItem[] }) {
  return (
    <div className="space-y-2">
      {items.map((f) => (
        <details
          key={f.id}
          className="rounded-xl bg-ink-50 p-3 text-sm"
          open={items.length === 1}
        >
          <summary className="cursor-pointer font-semibold text-ink-900">
            Q. {f.question}
          </summary>
          <p className="mt-1 leading-relaxed">A. {f.answer}</p>
        </details>
      ))}
    </div>
  );
}
