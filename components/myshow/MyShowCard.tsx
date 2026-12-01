"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { RoutePanel } from "@/components/map/RoutePanel";
import { ParkingSpotButton, useParkingSpot } from "@/components/myshow/ParkingSpot";
import { Icon, type IconName } from "@/components/ui/Icon";
import { STEP_FREE_ICON, Switch } from "@/components/ui/Switch";
import { venueAccess } from "@/lib/data/venueAccess";
import { mw, stationName } from "@/lib/map/stationNames";
import { useStepFree } from "@/lib/map/useStepFree";
import { downloadIcs, MY_SHOW_KEY, parseMyShow, SEATVIEW_OF, showTimes, writeMyShow } from "@/lib/myshow";
import type { Lang } from "@/lib/tools/types";

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener("olpark-myshow", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("olpark-myshow", cb);
  };
};
const snapshot = () => {
  try {
    return localStorage.getItem(MY_SHOW_KEY);
  } catch {
    return null;
  }
};
/** 저장한 주차 구역 → 그 구역의 출입문 이름 */
/** 주차 구역 → 가까운 문(이름은 messages 의 parking.gates — 4개 언어) */
const ZONE_GATE = new Set(["east2", "south2", "north2"]);

/**
 * 홈 맨 위 '내 공연' 여정 타임라인(D-3) — 저장한 공연이 있을 때만 보인다(브라우저 저장).
 * 도착(역에서 가는 길 지도 / 주차) → 입장 게이트(계단 없는 길) → 내 좌석(좌석 시야) → 공연 후(출차 예보·대중교통).
 * 단계의 시각은 KOPIS 시작 시각 + 러닝타임으로 계산한 '예상'이고, 새 수치는 만들지 않는다.
 */
export function MyShowCard({ today }: { today: string }) {
  const t = useTranslations("myshow");
  const j = useTranslations("journey");
  const locale = useLocale();
  const lang = locale as Lang;
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const [stepFree, setStepFree] = useStepFree();
  const spot = useParkingSpot();
  const s = parseMyShow(raw);
  if (!s) return null;
  const days = Math.round((Date.parse(`${s.date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  const past = days < 0;
  const times = showTimes(s, s.date);
  const seat = s.venue ? SEATVIEW_OF[s.venue] : undefined;
  const acc = venueAccess(s.venue);
  const sfRoute = acc?.routes.find((r) => r.stepFree);
  const dateText = new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", weekday: "short", timeZone: "UTC" }).format(new Date(`${s.date}T00:00:00Z`));
  const exitHref = `/exit?event=${encodeURIComponent(s.id)}&date=${s.date}`;
  const primary = "btn-primary inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-4 text-sm";
  // 주된 행동(출차 예보)만 꽉 찬 초록, 나머지는 회색 면 버튼(2026-12-01 정돈)
  const grey = "tap inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-ink-50 px-4 text-sm font-semibold text-ink-900 hover:bg-ink-100";
  const secondary = "inline-flex items-center gap-1 text-sm font-semibold text-brand-700 underline-offset-2 hover:underline";

  const steps: { icon: IconName; title: string; when?: string; body: React.ReactNode }[] = [
    {
      icon: "train",
      title: j("steps.arrive"),
      when: times ? j("steps.arriveWhen", { start: times.start }) : undefined,
      body: (
        <div className="space-y-3">
          {acc ? <RoutePanel venue={s.venue} /> : <p className="muted text-sm">{j("steps.noRoute")}</p>}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-ink-900">{j("steps.byCar")}</span>
            <Link href="/#parking" className={secondary}>
              <Icon name="parking" className="h-4 w-4" /> {j("steps.parkingNow")}
            </Link>
            <ParkingSpotButton />
          </div>
        </div>
      ),
    },
    {
      icon: "home",
      title: j("steps.gate"),
      body: (
        <div className="text-sm">
          {acc ? (
            <p>
              {sfRoute?.stepFree
                ? j("steps.gateDesc", { venue: s.venueName ?? "", from: `${stationName(sfRoute.station, lang)} ${mw(sfRoute.stepFree.via, lang)}`, min: sfRoute.stepFree.timeMin })
                : j("steps.gateDescPlain", { venue: s.venueName ?? "" })}
            </p>
          ) : (
            <p className="muted">{j("steps.gateNone")}</p>
          )}
          <Switch checked={stepFree} onChange={setStepFree} label={j("stepFree.label")} icon={STEP_FREE_ICON} className="mt-2" />
        </div>
      ),
    },
    {
      icon: "seat",
      title: j("steps.seat"),
      body: seat ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>{j("steps.seatDesc")}</span>
          <Link href={`/seats?venue=${seat}`} className={grey}>
            <Icon name="seat" className="h-4 w-4" /> {j("steps.seatBtn")}
          </Link>
        </div>
      ) : (
        <p className="muted text-sm">{j("steps.seatNone")}</p>
      ),
    },
    {
      icon: "car",
      title: j("steps.after"),
      when: times ? j("steps.afterWhen", { end: times.end }) + (times.assumed ? ` ${j("steps.assumed", { rt: times.runtime })}` : "") : undefined,
      body: (
        <div className="space-y-2 text-sm">
          <p>{j("steps.afterDesc")}</p>
          {spot && (
            <p className="rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-800">
              {j("parking.savedLine", { zone: j(`parking.zones.${spot.zone}`) })}
              {ZONE_GATE.has(spot.zone) ? ` · ${j("steps.nearGate", { gate: j(`parking.gates.${spot.zone}`) })}` : ""} · {j("steps.zoneNote")}
              {spot.memo ? ` · ${spot.memo}` : ""}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Link href={exitHref} className={primary}>
              <Icon name="car" className="h-4 w-4" /> {j("steps.exitBtn")}
            </Link>
            <Link href={`${exitHref}#transit`} className={secondary}>
              <Icon name="train" className="h-4 w-4" /> {j("steps.transitBtn")}
            </Link>
          </div>
        </div>
      ),
    },
  ];

  return (
    <section id="myshow" className="card mb-6 scroll-mt-20 p-5 lg:mb-8 lg:p-6" aria-labelledby="myshow-title">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs font-semibold text-brand-700">
            {t("title")}
            <span className={`rounded-full px-2 py-0.5 ${past ? "bg-ink-100 text-ink-700" : "bg-brand-solid text-white"}`}>{past ? t("past") : days === 0 ? t("today") : t("dday", { n: days })}</span>
          </p>
          <h2 id="myshow-title" className="mt-1 text-xl font-bold leading-snug text-ink-900 lg:text-2xl">
            {s.title}
          </h2>
          <p className="muted mt-0.5 text-sm">
            {dateText}
            {s.venueName ? ` · ${s.venueName}` : ""}
          </p>
        </div>
        <button type="button" onClick={() => writeMyShow(null)} className="tap inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl bg-ink-50 px-3 text-sm font-semibold text-ink-800 hover:bg-ink-100" aria-label={t("remove")}>
          <Icon name="close" className="h-5 w-5" /> <span className="hidden sm:inline">{t("remove")}</span>
        </button>
      </div>

      {past ? (
        <p className="muted mt-3 text-sm">{t("past")}</p>
      ) : (
        <ol className="mt-4 space-y-0" aria-label={j("timeline")}>
          {steps.map((st, i) => (
            <li key={st.title} className="relative flex gap-3 pb-5 last:pb-0">
              {i < steps.length - 1 && <span aria-hidden className="absolute top-9 left-[17px] h-[calc(100%-2.25rem)] w-0.5 bg-ink-100" />}
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700" aria-hidden>
                <Icon name={st.icon} className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1 pt-1">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-base font-bold text-ink-900">
                    {i + 1}. {st.title}
                  </span>
                  {st.when && <span className="muted text-xs">{st.when}</span>}
                </p>
                <div className="mt-2">{st.body}</div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--line)] pt-3 text-xs">
        <button type="button" onClick={() => downloadIcs(s, { url: `${location.origin}/events/${encodeURIComponent(s.id)}`, alarm: t("icsAlarm"), note: t("icsNote") })} className={secondary}>
          <Icon name="calendar" className="h-4 w-4" /> {t("calendar")}
        </button>
        <Link href={`/events/${encodeURIComponent(s.id)}`} className={secondary}>
          <Icon name="info" className="h-4 w-4" /> {t("info")}
        </Link>
        <span className="muted ml-auto">{j("estimateNote")}</span>
      </div>
    </section>
  );
}
