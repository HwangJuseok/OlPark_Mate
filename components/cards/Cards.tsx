"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";
import type { FaqItem, LostItem } from "@/lib/data/types";
import type { WeatherDay, WeatherHour } from "@/lib/data/weather";
import type { CrowdDay } from "@/lib/tools/crowd";
import type { EventsData } from "@/lib/tools/events";
import type { ParkingData } from "@/lib/tools/parking";

export const LEVEL_COLOR = { smooth: "bg-ok", busy: "bg-warn", full: "bg-bad" } as const;
export const CROWD_COLOR = { low: "text-ok", mid: "text-warn", high: "text-bad" } as const;

export function EventList({ data, limit = 4, showRecent = true, hideEmptyNote = false }: { data: EventsData; limit?: number; showRecent?: boolean; hideEmptyNote?: boolean }) {
  const t = useTranslations("home");
  const tc = useTranslations("common");
  const list = data.events.length ? data.events : showRecent ? data.recent : [];
  return (
    <div>
      {!data.events.length && !hideEmptyNote && <p className="muted mb-2 text-sm">{t("noEventsToday")}</p>}
      {!data.events.length && showRecent && list.length > 0 && <p className="mb-1 text-xs font-semibold text-navy-700">Recent</p>}
      <ul className="space-y-2">
        {list.slice(0, limit).map((e) => (
          <li key={e.id} className="flex gap-3">
            {e.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={e.imageUrl} alt="" loading="lazy" className="h-16 w-12 shrink-0 rounded-md bg-navy-100 object-cover" />
            ) : (
              <div className="grid h-16 w-12 shrink-0 place-items-center rounded-md bg-navy-100 text-navy-700">
                <Icon name="music" />
              </div>
            )}
            <div className="min-w-0">
              <Link href={`/events/${encodeURIComponent(e.id)}`} className="line-clamp-2 text-sm font-semibold leading-snug underline-offset-2 hover:underline">
                {e.title}
              </Link>
              <p className="muted text-xs">
                {e.startDate}
                {e.endDate && e.endDate !== e.startDate ? ` ~ ${e.endDate}` : ""}
                {e.venueName ? ` · ${e.venueName}${e.venueInferred ? "*" : ""}` : ""}
              </p>
              {e.url && (
                <a href={e.url} target="_blank" rel="noreferrer" className="text-xs text-orange-600 underline">
                  {tc("detail")} ↗
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
      {list.some((e) => e.venueInferred) && <p className="muted mt-1 text-[11px]">* venue inferred from title</p>}
    </div>
  );
}

export function ParkingView({ data }: { data: ParkingData }) {
  const t = useTranslations("home");
  const tc = useTranslations("common");
  return (
    <div>
      <p className="text-3xl font-bold text-navy-900">
        {data.liveTotal !== null ? tc("cars", { n: data.liveTotal.toLocaleString() }) : "—"}
      </p>
      <p className="muted text-xs">{t("parkingZones")}</p>
      {data.occupancyPct !== undefined && data.level && (
        <div className="mt-2">
          <div className="flex items-center justify-between text-xs">
            <span>
              {tc("estOccupancy")} <b>{data.occupancyPct}%</b> · {tc(`level.${data.level}`)}
            </span>
            <span className="chip text-[10px]">{tc("estimate")}</span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-navy-100" role="meter" aria-label={tc("estOccupancy")} aria-valuenow={data.occupancyPct} aria-valuemin={0} aria-valuemax={100}>
            <div className={`h-full rounded-full ${LEVEL_COLOR[data.level]}`} style={{ width: `${Math.min(100, data.occupancyPct)}%` }} />
          </div>
          <p className="muted mt-0.5 text-[10px]">
            {tc("occupancyBasis", { cap: (data.capacityEst ?? 0).toLocaleString(), busy: data.thresholds?.busyPct ?? 0, full: data.thresholds?.fullPct ?? 0 })}
          </p>
        </div>
      )}
      {data.state && data.state !== "ok" && (
        <p className="mt-1 rounded bg-orange-50 px-2 py-0.5 text-xs text-orange-600">
          {data.state === "maintenance" ? tc("maintenance") : tc("lastValue")} · {data.observedAt?.slice(11, 16)} UTC
        </p>
      )}
      <p className="mt-3 mb-1 text-xs font-semibold">
        {t("congestion")} · {data.hour}:00 ({data.dayType})
      </p>
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
        {data.zones.map((z) => {
          const lv = z.typicalLevel ?? z.lastLevel;
          return (
            <div key={z.zone} className="rounded-lg border border-[var(--line)] p-1.5 text-center" title={`${z.samples} samples`}>
              <div className="text-xs font-bold">{z.zone}</div>
              <div className={`mx-auto mt-1 h-1.5 w-8 rounded-full ${LEVEL_COLOR[lv]}`} />
              <div className="muted mt-0.5 text-[10px]">{z.typicalLevel ? "typ." : `last ${z.lastDate.slice(5)}`}</div>
            </div>
          );
        })}
      </div>
      <p className="muted mt-1 text-[11px]">
        <span className="mr-2"><i className="mr-1 inline-block h-2 w-2 rounded-full bg-ok" />원활 smooth</span>
        <span className="mr-2"><i className="mr-1 inline-block h-2 w-2 rounded-full bg-warn" />혼잡 busy</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-bad" />만차 full</span>
        <span className="ml-2">({data.recordRange.from}~{data.recordRange.to}, {data.recordRange.days}d)</span>
      </p>
    </div>
  );
}

const SKY_ICON = { clear: "sun", cloudy: "cloud", rain: "rain", snow: "rain" } as const;

export function WeatherView({ now, day, hours }: { now?: { temp?: number; sky: WeatherDay["sky"] }; day?: WeatherDay; hours?: WeatherHour[] }) {
  if (!day && !now) return <p className="muted text-sm">—</p>;
  return (
    <div>
      <div className="flex items-center gap-3">
        <Icon name={SKY_ICON[(now?.sky ?? day?.sky) || "cloudy"]} className="h-10 w-10 text-orange-500" />
        <div>
          <p className="text-2xl font-bold">{now?.temp !== undefined ? `${Math.round(now.temp)}°C` : `${day?.tMax ?? "-"}°C`}</p>
          {day && (
            <p className="muted text-xs">
              {Math.round(day.tMin ?? 0)}° / {Math.round(day.tMax ?? 0)}° · ☂ {day.rainProb ?? "-"}%
            </p>
          )}
        </div>
      </div>
      {hours && hours.length > 0 && (
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1 text-center text-[11px]" tabIndex={0} role="region" aria-label="hourly forecast">
          {hours.filter((_, i) => i % 3 === 0).map((h) => (
            <div key={h.time} className="min-w-10">
              <div className="muted">{h.time.slice(11, 13)}h</div>
              <div className="font-semibold">{h.temp !== undefined ? Math.round(h.temp) : "-"}°</div>
              <div className="text-navy-600">{h.rainProb ?? 0}%</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CrowdGauge({ day }: { day: CrowdDay }) {
  const t = useTranslations("home");
  return (
    <div>
      <div className="flex items-end gap-2">
        <span className={`text-3xl font-bold ${CROWD_COLOR[day.level]}`}>{day.score}</span>
        <span className={`pb-1 text-sm font-semibold ${CROWD_COLOR[day.level]}`}>{t(`crowdLevel.${day.level}`)}</span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-navy-100" role="meter" aria-label={t("crowdLevel." + day.level)} aria-valuenow={day.score} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-gradient-to-r from-ok via-warn to-bad" style={{ width: `${day.score}%` }} />
      </div>
      <p className="muted mt-1 text-[11px]">
        events +{day.parts.events} · weekend +{day.parts.weekend} · season {day.parts.season >= 0 ? "+" : ""}
        {day.parts.season}
      </p>
      <Link href="/calendar" className="mt-1 inline-block text-xs text-orange-600 underline">
        → Calendar
      </Link>
    </div>
  );
}

export function LostList({ items }: { items: LostItem[] }) {
  return (
    <ul className="divide-y divide-[var(--line)]">
      {items.map((i) => (
        <li key={i.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
          <span className="font-semibold">{i.item}</span>
          <span className="muted truncate text-xs">
            {i.foundDate} · {i.park} · {i.place}
          </span>
          {i.status && <span className="chip shrink-0">{i.status}</span>}
        </li>
      ))}
    </ul>
  );
}

export function FaqList({ items }: { items: FaqItem[] }) {
  return (
    <div className="space-y-2">
      {items.map((f) => (
        <details key={f.id} className="rounded-lg bg-navy-50 p-2 text-sm" open={items.length === 1}>
          <summary className="cursor-pointer font-semibold">Q. {f.question}</summary>
          <p className="mt-1 leading-relaxed">A. {f.answer}</p>
        </details>
      ))}
    </div>
  );
}
