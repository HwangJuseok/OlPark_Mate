"use client";

import { Fold } from "@/components/ui/Fold";
import { todayKST } from "@/lib/time";
import { Thumb } from "@/components/ui/Thumb";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Switch } from "@/components/ui/Switch";
import type { LostEntry } from "@/lib/data/lostParse";
import type { FaqItem, LostItem } from "@/lib/data/types";
import type { WeatherDay, WeatherHour } from "@/lib/data/weather";
import type { CrowdDay } from "@/lib/tools/crowd";
import type { EventsData } from "@/lib/tools/events";
import type { PublicParkingLot } from "@/lib/data/types";
import type { ParkingData } from "@/lib/tools/parking";
import type { Lang } from "@/lib/tools/types";
import { lostCenterLabel, lostItemLabel } from "@/lib/i18n/labels";
import { groupLostEntries, lostStatus, type LostStatusResult } from "@/lib/data/lostStatus";
import type { LostTransfer } from "@/lib/data/lostTransfer";
import { POLICE_LOST_URL } from "@/lib/data/lostLinks";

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
  expandable = false,
}: {
  data: EventsData;
  limit?: number;
  showRecent?: boolean;
  hideEmptyNote?: boolean;
  /** true 면 limit 을 넘는 공연을 '더 보기'로 펼칠 수 있다 — 챗봇 카드가 답 본문과 같은 목록 전체를 보여 주게(F-10) */
  expandable?: boolean;
}) {
  const t = useTranslations("home");
  const tc = useTranslations("common");
  const list = data.events.length ? data.events : showRecent ? data.recent : [];
  const [all, setAll] = useState(false);
  const firstNew = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (all) firstNew.current?.querySelector("a")?.focus();
  }, [all]);
  const shown = expandable && all ? list : list.slice(0, limit);
  const rest = list.length - shown.length;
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
        {shown.map((e, i) => (
          <li key={e.id} ref={i === limit ? firstNew : undefined} className="flex gap-3">
            {e.imageUrl ? (
              <Thumb
                src={e.imageUrl}
                width={48}
                height={64}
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
                className="line-clamp-2 text-sm font-semibold leading-snug text-ink-900 underline-offset-2 hover:underline"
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
                  className="-my-1 inline-flex min-h-6 items-center py-1 text-xs font-medium text-brand-600"
                >
                  {tc("detail")} ›
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
      {expandable && rest > 0 && (
        <button type="button" onClick={() => setAll(true)} className="tap mt-3 flex min-h-11 w-full items-center justify-center rounded-xl bg-ink-50 text-sm font-semibold text-ink-900 hover:bg-ink-100">
          {tc("moreCount", { n: rest })}
        </button>
      )}
      {list.some((e) => e.venueInferred) && (
        <p className="muted mt-2 text-2xs">{t("venueInferred")}</p>
      )}
    </div>
  );
}

type LotSort = "rec" | "near" | "cheap" | "spaces";
/** 정렬: 추천순(어댑터 순서: 1.5km 안 → 같은 동 → 거리순) · 가까운 순 · 요금 낮은 순(분당 요금) · 자리 많은 순(실시간 빈자리, 없으면 면수) */
function sortLots(lots: PublicParkingLot[], by: LotSort) {
  if (by === "rec") return lots;
  const key = (l: PublicParkingLot) =>
    by === "near"
      ? (l.distanceKm ?? Infinity)
      : by === "cheap"
        ? !l.paid
          ? 0
          : l.feeWon && l.feeMin
            ? l.feeWon / l.feeMin
            : Infinity
        : -(l.free ?? l.total);
  return [...lots].sort(
    (a, b) =>
      key(a) - key(b) ||
      (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity),
  );
}

function LotRow({ l, today }: { l: PublicParkingLot; today: string }) {
  const tc = useTranslations("common");
  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <span className="min-w-0 text-sm">
        <span className="font-semibold text-ink-900">{l.name}</span>
        {l.disabled && (
          <span
            className="ml-1 rounded bg-brand-50 px-1 text-2xs font-bold text-brand-700"
            title={tc("pub.disabled")}
          >
            <Icon name="access" className="inline h-3.5 w-3.5 align-[-2px]" />
            <span className="sr-only">{tc("pub.disabled")}</span>
          </span>
        )}
        {l.free !== undefined && (
          <span
            className={`ml-1.5 text-xs font-bold ${l.free > 0 ? "text-ok" : "text-bad"}`}
          >
            {tc("pub.free", {
              free: l.free.toLocaleString(),
              total: l.total.toLocaleString(),
            })}
          </span>
        )}
        <span className="muted block text-xs">
          {[
            l.distanceKm !== undefined
              ? tc("pub.km", { n: l.distanceKm })
              : l.addr,
            l.free === undefined
              ? tc("pub.spaces", { n: l.total.toLocaleString() })
              : undefined,
            l.feeWon && l.feeMin
              ? tc("pub.fee", { min: l.feeMin, won: l.feeWon.toLocaleString() })
              : !l.paid
                ? tc("pub.freeOfCharge")
                : undefined,
            l.updatedAt
              ? tc("pub.asOf", {
                  t:
                    l.updatedAt.slice(0, 10) === today
                      ? l.updatedAt.slice(11, 16)
                      : l.updatedAt.slice(5, 16),
                })
              : undefined,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <a
        href={
          l.lat !== undefined && l.lon !== undefined
            ? `https://map.kakao.com/link/map/${encodeURIComponent(l.name)},${l.lat},${l.lon}`
            : `https://map.kakao.com/link/search/${encodeURIComponent(l.addr)}`
        }
        target="_blank"
        rel="noopener noreferrer"
        className="chip shrink-0 text-2xs"
      >
        {tc("pub.map")} ↗
      </a>
    </li>
  );
}

/**
 * 공원 근처 공영주차장(서울시 + 송파·강동구). 공원 주차장이 붐비면 펼쳐서 먼저 권하고, 아니면 접어 둔다.
 * 카드에는 추천순 4곳만, '전체 보기'는 창(dialog)으로 열어 정렬(추천·거리·요금·자리)과 ♿ 거르기를 한다.
 * 실시간 빈자리는 서울시 시영주차장만 있다. 좌표가 없는 구영 주차장은 거리 대신 주소를 보여 준다.
 */
function PublicLots({
  lots,
  busy,
}: {
  lots: PublicParkingLot[];
  busy: boolean;
}) {
  const tc = useTranslations("common");
  const today = todayKST(); // 실시간 대수의 갱신 시각(updatedAt)은 KST 벽시계라 오늘도 KST 로(전에는 UTC 날짜라 00~09시에 어제로 봤다)
  const dlg = useRef<HTMLDialogElement>(null);
  const [sort, setSort] = useState<LotSort>("rec");
  // 장애인 전용 주차구역이 있는 곳만(구청 주차장정보 파일 기준 — 서울시 API 만 있는 곳은 알 수 없어 뺀다)
  const [onlyDis, setOnlyDis] = useState(false);
  const SHOW = 4;
  const all = sortLots(onlyDis ? lots.filter((l) => l.disabled) : lots, sort);
  const list = (
    <>
      <ul className="mt-1 divide-y divide-[var(--line)]">
        {lots.slice(0, SHOW).map((l) => (
          <LotRow key={l.id} l={l} today={today} />
        ))}
      </ul>
      {lots.length > SHOW && (
        <button
          type="button"
          onClick={() => dlg.current?.showModal()}
          aria-haspopup="dialog"
          className="mt-1 w-full rounded-lg py-2 text-center text-xs font-semibold text-brand-700 hover:bg-brand-50"
        >
          {tc("pub.all", { n: lots.length })}
        </button>
      )}
      <dialog
        ref={dlg}
        aria-labelledby="lots-title"
        onClick={(e) => {
          if (e.target === dlg.current) dlg.current?.close(); // 바깥(배경)을 누르면 닫기
        }}
        className="m-auto max-h-[85dvh] w-[min(100%-1.5rem,34rem)] overflow-hidden rounded-2xl bg-[var(--card)] p-0 text-ink-900 backdrop:bg-black/45"
      >
        <div className="flex max-h-[85dvh] flex-col">
          <div className="border-b border-[var(--line)] p-4 pb-3">
            <div className="flex items-center justify-between gap-3">
              <h2 id="lots-title" className="text-base font-bold">
                {tc("pub.title", { n: lots.length })}
              </h2>
              <button
                type="button"
                onClick={() => dlg.current?.close()}
                className="chip px-3 py-1.5 text-sm"
              >
                <Icon name="close" className="inline h-4 w-4 align-[-3px]" /> {tc("close")}
              </button>
            </div>
            <div
              role="radiogroup"
              aria-label={tc("pub.sort")}
              className="mt-3 flex flex-wrap gap-1.5"
            >
              {(["rec", "near", "cheap", "spaces"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={sort === k}
                  onClick={() => setSort(k)}
                  className={`chip px-3 py-1.5 text-xs ${sort === k ? "chip-on" : ""}`}
                >
                  {tc(`pub.sort_${k}`)}
                </button>
              ))}
            </div>
            <Switch
              checked={onlyDis}
              onChange={setOnlyDis}
              icon="access"
              className="mt-2.5"
              label={tc("pub.onlyDisabled", {
                n: lots.filter((l) => l.disabled).length,
              })}
            />
            <p className="muted mt-1 text-2xs leading-relaxed">
              {tc(`pub.sortNote_${sort}`)}
            </p>
          </div>
          <ul className="divide-y divide-[var(--line)] overflow-y-auto px-4 pb-3">
            {all.map((l) => (
              <LotRow key={l.id} l={l} today={today} />
            ))}
          </ul>
        </div>
      </dialog>
    </>
  );
  return busy ? (
    <div className="mt-4 rounded-xl bg-ink-50 p-3">
      <p className="text-sm font-bold text-ink-900">{tc("pub.busyTitle")}</p>
      <p className="muted text-xs">{tc("pub.note")}</p>
      {list}
    </div>
  ) : (
    <details className="group mt-4">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold text-ink-900 [&::-webkit-details-marker]:hidden">
        {tc("pub.title", { n: lots.length })}
        <span className="text-xs font-semibold text-brand-600 group-open:hidden">
          {tc("pub.show")}
        </span>
      </summary>
      <p className="muted mt-1 text-xs">{tc("pub.note")}</p>
      {list}
    </details>
  );
}

/** 추정이 섞인 대수는 10대 단위로 보여 준다(D-085) */
const r10 = (n: number) => Math.round(n / 10) * 10;

/** 주차 현황: 큰 숫자 → 한 줄 상태 → 3칸 단계 막대 → (펼치면) 계산 방법 → 구역별 혼잡도(상태별로 묶음) */
/**
 * 주차 현황. fold(홈 카드): 큰 숫자 · 구역 합계 · 단계 배지 + 한 줄 판단 + '추정' 표시 · 단계 막대만 먼저 보이고,
 * 장기 주차 추정분 계산·수용량 대비 비율·평소 비교·계산 방법·구역별 기록은 '자세히'(Fold)로 접는다(2026-12-01 정돈).
 * 판단 보류 배지와 한 줄 이유, 갱신 상태 경고, 공영주차장 안내는 접지 않는다. 채팅 카드(fold 없음)는 전처럼 모두 펼친다.
 */
export function ParkingView({ data, fold = false }: { data: ParkingData; fold?: boolean }) {
  const t = useTranslations("home");
  const tc = useTranslations("common");
  const zoneLocale = useLocale();
  const zoneDate = (d: string) => new Intl.DateTimeFormat(zoneLocale, { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const lv = data.level;
  const j = data.judgement;
  const cap = (data.capacityEst ?? 0).toLocaleString();
  const zonesTypical = data.zones.some((z) => z.typicalLevel);
  const groups = LEVEL_ORDER.map((level) => ({
    level,
    zones: data.zones.filter((z) => (z.typicalLevel ?? z.lastLevel) === level),
  })).filter((g) => g.zones.length);
  const zoneGroups = groups.length > 0 ? (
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
                        className="rounded-md bg-ink-50 px-2 py-0.5 text-xs font-semibold text-ink-800"
                      >
                        {z.zone}
                        {!z.typicalLevel && (
                          <span className="muted ml-1 text-2xs font-normal">
                            {tc("lastFullOn", { date: zoneDate(z.lastDate) })}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
            <p className="muted mt-2 text-2xs">
              {tc("recordRange", {
                from: data.recordRange.from,
                to: data.recordRange.to,
                days: data.recordRange.days,
              })}
            </p>
          </div>
  ) : null;
  // 근거(장기 주차 추정분 계산·수용량 대비 비율·평소 비교·계산 방법) — 홈 카드에서는 '자세히' 안으로
  const parkingBasis = data.occupancyPct !== undefined && lv ? (
    <>
            {/* 낮(D-085): 큰 숫자는 원시 대수 그대로, 단계·점유율은 장기 주차 추정분을 뺀 보정 대수로 — 둘 다 보인다 */}
            {j?.basis === "live" && j.correctedTotal !== undefined && j.longTermEst !== undefined ? (
              <p className="muted mt-1.5 text-xs leading-relaxed">
                {tc("parkingCorrected", { lt: r10(j.longTermEst).toLocaleString(), ct: r10(j.correctedTotal).toLocaleString(), cap, pct: j.occupancyPct, date: j.liveFloor?.date ?? "" })}{" "}
                <span className="chip !py-0 text-2xs">{tc("estimate")}</span>
              </p>
            ) : (
              <p className="muted mt-1.5 text-xs">
                {tc("parkingScale", { cap, pct: data.occupancyPct })}{" "}
                <span className="chip !py-0 text-2xs">{tc("estimate")}</span>
              </p>
            )}
            {j?.basis === "live" && j.vsUsual && (
              <p className="mt-1.5 text-xs leading-relaxed text-ink-800">
                <b>{tc(`parkingVs.${j.vsUsual}`, { day: tc(j.usual.dayType), hour: j.usual.hour })}</b>{" "}
                <span className="muted">
                  {tc("parkingUsual", { median: j.usual.median.toLocaleString(), p90: j.usual.p90.toLocaleString() })}
                  {j.pctOfEventDayPeak !== null && <> · {tc("parkingPeakShare", { peak: j.eventDayPeak.median.toLocaleString(), pct: j.pctOfEventDayPeak })}</>}
                </span>
              </p>
            )}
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
    </>
  ) : null;
  return (
    <div>
      <p className="text-3xl font-bold leading-tight text-ink-900">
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
            {fold && <span className="chip !py-0 text-2xs">{tc("estimate")}</span>}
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
                  className={`mt-1 text-center text-2xs ${k === lv ? "font-bold text-ink-900" : "muted"}`}
                >
                  {tc(`level.${k}`)}
                </p>
              </div>
            ))}
          </div>
          {!fold && parkingBasis}
        </div>
      )}
      {/* 판단 보류(D-084): 심야·이른 아침에는 실시간 대수만 보여 주고 혼잡·만차 단계는 내지 않는다 */}
      {data.liveTotal !== null && data.held && (
        <div className="mt-3 rounded-xl bg-ink-50 p-3">
          <span className="chip">{tc("levelHeld")}</span>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-800">{tc("parkingHeld")}</p>
          {!fold && <p className="muted mt-1 text-xs leading-relaxed">{tc("parkingHeldWhy")}</p>}
        </div>
      )}
      {/* 실시간 값을 못 받았을 때: 2025 같은 요일 유형·시간대 기록으로 내린 판단(F-07) */}
      {data.liveTotal === null && j?.basis === "usual" && j.level && (
        <div className="mt-3 rounded-xl bg-ink-50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`pill ${LEVEL_PILL[j.level]}`}>{tc(`level.${j.level}`)}</span>
            <span className="chip !py-0 text-2xs">{tc("estimate")}</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-800">
            {tc("parkingUsualOnly", { day: tc(j.usual.dayType), hour: j.usual.hour, median: j.usual.median.toLocaleString(), p90: j.usual.p90.toLocaleString() })}
          </p>
        </div>
      )}
      {data.state && data.state !== "ok" && (
        <p className="pill-warn mt-2 rounded-lg px-2.5 py-1.5 text-xs">
          {data.state === "maintenance" ? tc("maintenance") : tc("lastValue")} ·{" "}
          {data.observedAt?.slice(11, 16)} UTC
        </p>
      )}

      {fold ? (
        (parkingBasis || zoneGroups || (data.liveTotal !== null && data.held)) && <Fold label={tc("detail")}>
          {parkingBasis}
          {data.liveTotal !== null && data.held && <p className="muted mt-1 text-xs leading-relaxed">{tc("parkingHeldWhy")}</p>}
          {zoneGroups}
        </Fold>
      ) : (
        zoneGroups
      )}
      {data.publicLots && data.publicLots.length > 0 && (
        <PublicLots lots={data.publicLots} busy={!!data.parkBusy} />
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
  fold = false,
}: {
  now?: { temp?: number; sky: WeatherDay["sky"] };
  day?: WeatherDay;
  hours?: WeatherHour[];
  days?: WeatherDay[];
  /** 홈 카드: 지금 기온 한 줄을 먼저 보이고 시간대별·앞으로 3일은 '자세히'로 접는다(2026-12-01 정돈) */
  fold?: boolean;
}) {
  const t = useTranslations("home");
  const tc = useTranslations("common");
  const locale = useLocale();
  const wd = (d: string) =>
    new Intl.DateTimeFormat(locale, {
      weekday: "short",
      timeZone: "UTC",
    }).format(new Date(`${d}T00:00:00Z`));
  if (!day && !now) return <p className="muted text-sm">—</p>;
  const extra = (
    <>
        {hours && hours.length > 0 && (
          <div
            className="mt-3 flex gap-2 overflow-x-auto pb-1 text-center text-xs"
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
                  <div className="text-2xs text-ink-700">
                    <Icon name="umbrella" className="inline h-3.5 w-3.5 align-[-2px]" />{h.rainProb ?? 0}%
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
                  className="flex items-center gap-2 py-1.5 text-xs"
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
                    <Icon name="umbrella" className="inline h-3.5 w-3.5 align-[-2px]" /> {d.rainProb ?? "-"}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
    </>
  );
  return (
    <div>
      <div className="flex items-center gap-3">
        <Icon
          name={SKY_ICON[(now?.sky ?? day?.sky) || "cloudy"]}
          className="h-10 w-10 text-brand-500"
        />
        <div>
          <p className="text-3xl font-bold leading-tight text-ink-900">
            {now?.temp !== undefined
              ? `${Math.round(now.temp)}°C`
              : `${day?.tMax ?? "-"}°C`}
          </p>
          {day && (
            <p className="muted text-xs">
              {Math.round(day.tMin ?? 0)}° / {Math.round(day.tMax ?? 0)}° · <Icon name="umbrella" className="inline h-3.5 w-3.5 align-[-2px]" />{" "}
              {day.rainProb ?? "-"}%
            </p>
          )}
        </div>
      </div>
      {fold ? (
        <Fold label={tc("detail")}>{extra}</Fold>
      ) : (
        extra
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
          className={`text-3xl font-bold leading-tight ${CROWD_COLOR[day.level]}`}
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
      <p className="muted mt-1 text-2xs">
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

/** 유실물: 공고 본문의 표를 물건 단위로 — 넓은 화면은 한 줄 표(상태 칸 따로), 좁은 화면은 한 줄 카드. 누르면 상세 창 */
export function LostEntries({
  entries,
  transfers = [],
  compact = false,
  pageSize,
}: {
  entries: LostEntry[];
  /** 이관 기록(공고의 이관 안내 문장에서, lib/data/lostTransfer). 없으면 연락됨 외에는 '확인 필요' */
  transfers?: LostTransfer[];
  compact?: boolean;
  /** 주면 처음에 이만큼만 보이고 '더 보기'로 이만큼씩 펼친다(유실물 화면 10개, F-01). 안 주면 전부 */
  pageSize?: number;
}) {
  const t = useTranslations("lost");
  const tcm = useTranslations("common");
  const lang = useLocale() as Lang;
  // 품명은 자유 텍스트라 번역하지 않는다. 범주가 잡히면 "Wallet (지갑)", 아니면 원문 + 원문 표시(D-076 L5)
  const itemText = (s: string) => {
    const r = lostItemLabel(s, lang);
    return r.categorized || lang === "ko" ? r.text : `${r.text} (${tcm("original")})`;
  };
  const [open, setOpen] = useState<LostEntry | null>(null);
  const [now] = useState(() => Date.now()); // 처음 그릴 때 한 번만 읽는다(렌더링 순수성)
  const [shown, setShown] = useState(pageSize ?? Infinity);
  const box = useRef<HTMLDivElement>(null);
  const focusFrom = useRef<number | null>(null);
  // 펼친 뒤: 새로 나온 첫 줄로 초점을 옮긴다(키보드·화면 읽기 프로그램이 이어서 읽게). 표(넓은 화면)와 목록(좁은 화면) 중 보이는 쪽
  useEffect(() => {
    if (focusFrom.current === null) return;
    const els = box.current?.querySelectorAll<HTMLElement>(`[data-row="${focusFrom.current}"]`);
    focusFrom.current = null;
    for (const el of els ?? []) {
      if (el.offsetParent !== null) {
        el.focus();
        break;
      }
    }
  }, [shown]);
  if (!entries.length) return null;
  const allRows = groupLostEntries(entries); // 같은 접수일·품명·장소는 한 줄(D-076 L2)
  const rows = allRows.slice(0, shown);
  const left = allRows.length - rows.length;
  const centerText = (c?: string) => lostCenterLabel(c, lang);
  const dupTag = (n: number) => (n > 1 ? <span className="muted ml-1 text-2xs font-normal">({t("dupGrouped", { n })})</span> : null);
  // 보관 상태는 공고의 이관 안내로만 판정한다: 주인 연락됨 / 경찰서로 이관됨(날짜) / 안내센터 보관 중(이관 예정) / 확인 필요(lib/data/lostStatus, D-080)
  const stateOf = (e: LostEntry) => lostStatus(e, transfers, now);
  const status = (e: LostEntry) => <LostStatePill r={stateOf(e)} small />;
  const onKey = (e: React.KeyboardEvent, x: LostEntry) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setOpen(x);
    }
  };
  return (
    <div ref={box}>
      <table
        className={`w-full table-fixed text-left text-sm ${compact ? "hidden" : "hidden md:table"}`}
      >
        <colgroup>
          <col className="w-[7.5rem]" />
          <col className="w-[22%]" />
          <col className="w-[20%]" />
          <col />
          <col className="w-[9rem]" />
          <col className="w-[9rem]" />
        </colgroup>
        <thead>
          <tr className="muted border-b border-[var(--line)] text-xs">
            <th className="py-2 pr-3 font-semibold">{t("colDate")}</th>
            <th className="py-2 pr-3 font-semibold">{t("colItem")}</th>
            <th className="py-2 pr-3 font-semibold">{t("colPlace")}</th>
            <th className="py-2 pr-3 font-semibold">{t("colHow")}</th>
            <th className="py-2 pr-3 font-semibold">{t("colCenter")}</th>
            <th className="py-2 font-semibold">{t("colStatus")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--line)]">
          {rows.map((e, i) => (
            <tr
              key={i}
              data-row={i}
              tabIndex={0}
              role="button"
              aria-label={`${e.item} ${t("openDetail")}`}
              onClick={() => setOpen(e)}
              onKeyDown={(k) => onKey(k, e)}
              className="cursor-pointer hover:bg-ink-50 focus-visible:bg-ink-50"
            >
              <td className="truncate py-2.5 pr-3 text-ink-700">{e.date}</td>
              <td className="truncate py-2.5 pr-3 font-semibold text-ink-900">
                {itemText(e.item)}
                {e.qty && e.qty > 1 ? (
                  <span className="muted font-normal"> ×{e.qty}</span>
                ) : null}
                {dupTag(e.dup)}
              </td>
              <td className="truncate py-2.5 pr-3 text-ink-800">
                {e.place ?? "—"}
              </td>
              <td className="muted truncate py-2.5 pr-3 text-xs">
                {e.how ?? "—"}
              </td>
              <td className="truncate py-2.5 pr-3 text-xs text-ink-700">
                {centerText(e.center) ?? "—"}
              </td>
              <td className="py-2.5">{status(e)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul
        className={`divide-y divide-[var(--line)] ${compact ? "" : "md:hidden"}`}
      >
        {rows.map((e, i) => (
          <li key={i}>
            <button
              type="button"
              data-row={i}
              onClick={() => setOpen(e)}
              className="flex w-full items-center gap-3 py-2.5 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink-900">
                  {itemText(e.item)}
                  {e.qty && e.qty > 1 ? (
                    <span className="muted font-normal"> ×{e.qty}</span>
                  ) : null}
                  {dupTag(e.dup)}
                </span>
                <span className="muted block truncate text-xs">
                  {e.date} · {e.place ?? "—"}
                </span>
                <span className="mt-1 block">{status(e)}</span>
              </span>
              <span aria-hidden className="muted">
                ›
              </span>
            </button>
          </li>
        ))}
      </ul>
      {pageSize !== undefined && (
        <>
          {/* 지금 몇 개를 보고 있는지 — 펼칠 때 화면 읽기 프로그램이 읽는다 */}
          <p className="sr-only" role="status" aria-live="polite">
            {t("shownCount", { shown: rows.length, total: allRows.length })}
          </p>
          {left > 0 && (
            <button
              type="button"
              onClick={() => {
                focusFrom.current = rows.length;
                setShown((n) => n + pageSize);
              }}
              className="tap mt-3 flex min-h-11 w-full items-center justify-center gap-1 rounded-xl bg-ink-50 px-4 text-sm font-semibold text-ink-900 hover:bg-ink-100"
            >
              {t("showMore", { n: Math.min(pageSize, left) })}
              <span className="muted text-xs font-normal">{t("showMoreLeft", { left })}</span>
            </button>
          )}
        </>
      )}
      {open && (
        <LostDetail
          entry={open}
          state={stateOf(open)}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

/** 유실물 보관 상태 알약. 색은 기존 토큰만: 연락됨 = ok, 안내센터 보관 = warn, 이관됨·확인 필요 = 회색 */
function LostStatePill({ r, small = false }: { r: LostStatusResult; small?: boolean }) {
  const t = useTranslations("lost");
  const size = small ? "!py-0 !text-2xs" : "shrink-0";
  if (r.status === "contacted") return <span className={`pill pill-ok ${size}`}>{t("contacted")}</span>;
  if (r.status === "held") return <span className={`pill pill-warn ${size}`}>{t("statusHeld")}</span>;
  if (r.status === "transferred" && r.transfer)
    return (
      <span className={`pill bg-ink-50 text-ink-600 ${size}`}>
        {t("statusTransferred", { police: t(r.transfer.police === "송파경찰서" ? "policeSongpa" : "policeGeneric"), date: r.transfer.on })}
      </span>
    );
  return <span className={`pill bg-ink-50 text-ink-600 ${size}`}>{t("statusCheck")}</span>;
}

/** 유실물 상세 창(모달). Esc·바깥 누르기·닫기 버튼으로 닫힌다 */
function LostDetail({
  entry: e,
  state,
  onClose,
}: {
  entry: LostEntry;
  state: LostStatusResult;
  onClose: () => void;
}) {
  const t = useTranslations("lost");
  const tc = useTranslations("common");
  const lang = useLocale() as Lang;
  const itemText = (s: string) => {
    const r = lostItemLabel(s, lang);
    return r.categorized || lang === "ko" ? r.text : `${r.text} (${tc("original")})`;
  };
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const row = (label: string, value?: React.ReactNode) =>
    value ? (
      <div className="flex gap-3 py-2">
        <dt className="muted w-24 shrink-0 text-sm">{label}</dt>
        <dd className="min-w-0 text-sm text-ink-900">{value}</dd>
      </div>
    ) : null;
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(ev) => {
        if (ev.target === ref.current) ref.current?.close();
      }}
      aria-labelledby="lost-detail-title"
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-3xl bg-[var(--card)] p-0 text-[var(--fg)] shadow-2xl backdrop:bg-black/40"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="muted text-xs">{e.date}</p>
            <h2
              id="lost-detail-title"
              className="mt-0.5 text-xl font-bold tracking-tight text-ink-900"
            >
              {itemText(e.item)}
            </h2>
          </div>
          <LostStatePill r={state} />
        </div>
        <dl className="mt-4 divide-y divide-[var(--line)]">
          {row(t("colDate"), e.date)}
          {row(t("qty"), e.qty ? t("qtyN", { n: e.qty }) : undefined)}
          {row(t("colPlace"), e.place)}
          {row(t("colHow"), e.how)}
          {row(t("colCenter"), lostCenterLabel(e.center, lang))}
          {row(t("park"), e.park)}
          {row(
            t("post"),
            e.postTitle ? `${e.postTitle} (${e.postDate ?? ""})` : undefined,
          )}
        </dl>
        <div className="mt-4 space-y-2 rounded-2xl bg-ink-50 p-4 text-xs leading-relaxed text-ink-800">
          {e.how && <p>{t("howTip", { how: e.how })}</p>}
          {state.status === "transferred" && state.transfer ? (
            <>
              <p>{t("transferredTip", { police: t(state.transfer.police === "송파경찰서" ? "policeSongpa" : "policeGeneric"), date: state.transfer.on })}</p>
              <p>
                <a href={POLICE_LOST_URL} target="_blank" rel="noreferrer" className="-my-1 inline-block py-1 font-semibold underline underline-offset-2">
                  {t("policeLink")}
                </a>
              </p>
            </>
          ) : state.status === "check" ? (
            <p>{t("checkTip")}</p>
          ) : (
            e.center && <p>{t("contactTip", { center: lostCenterLabel(e.center, lang) ?? e.center })}</p>
          )}
          <p className="muted text-xs">{t("keepNote")}</p>
        </div>
        <form method="dialog" className="mt-5">
          <button className="btn-primary w-full rounded-xl py-3 text-sm">
            {tc("close")}
          </button>
        </form>
      </div>
    </dialog>
  );
}

export function FaqList({ items }: { items: FaqItem[] }) {
  const tc = useTranslations("common");
  const lang = useLocale();
  return (
    <div className="space-y-2">
      {/* FAQ 원천은 한국어뿐이다 — 다른 언어 화면에서는 번역을 지어내지 않고 원문임을 표시한다(F-12, M-34) */}
      {lang !== "ko" && items.length > 0 && (
        <p className="muted text-2xs">
          <span className="chip !py-0 text-2xs">{tc("original")}</span> {tc("originalFaqNote")}
        </p>
      )}
      {items.map((f) => (
        <details
          key={f.id}
          className="rounded-xl bg-ink-50 p-3 text-sm"
          open={items.length === 1}
          lang="ko"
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
