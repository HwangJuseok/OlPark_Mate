"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { RoutePanel } from "@/components/map/RoutePanel";
import { Icon } from "@/components/ui/Icon";
import { venueAccess } from "@/lib/data/venueAccess";
import {
  downloadIcs,
  MY_SHOW_KEY,
  SEATVIEW_OF,
  showTimes,
  writeMyShow,
  type MyShow,
} from "@/lib/myshow";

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

/**
 * 홈 맨 위 '내 공연' 카드 — 저장한 공연이 있을 때만 보인다.
 * 그날 시작·종료 예상(KOPIS 일정 + 러닝타임), 출차 예보·좌석 시야·길찾기(카카오맵)·캘린더를 한곳에.
 */
export function MyShowCard({ today }: { today: string }) {
  const t = useTranslations("myshow");
  const locale = useLocale();
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  if (!raw) return null;
  let s: MyShow;
  try {
    s = JSON.parse(raw) as MyShow;
  } catch {
    return null;
  }
  const days = Math.round(
    (Date.parse(`${s.date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
      86400000,
  );
  const past = days < 0;
  const times = showTimes(s, s.date);
  const seat = s.venue ? SEATVIEW_OF[s.venue] : undefined;
  const dateText = new Intl.DateTimeFormat(locale, {
    month: "long",
    day: "numeric",
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${s.date}T00:00:00Z`));
  const btn =
    "flex items-center justify-center gap-1.5 rounded-xl bg-[var(--card)] px-3 py-2.5 text-sm font-semibold text-ink-900 border border-[var(--line)] hover:bg-ink-50";
  return (
    <section
      className="card mb-3 border-2 border-brand-600/30 p-5 lg:mb-4 lg:p-6"
      aria-labelledby="myshow-title"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs font-semibold text-brand-700">
            ★ {t("title")}
            <span
              className={`rounded-full px-2 py-0.5 ${past ? "bg-ink-100 text-ink-700" : "bg-brand-solid text-white"}`}
            >
              {past
                ? t("past")
                : days === 0
                  ? t("today")
                  : t("dday", { n: days })}
            </span>
          </p>
          <h2
            id="myshow-title"
            className="mt-1 text-[19px] font-bold leading-snug text-ink-900 lg:text-[22px]"
          >
            {s.title}
          </h2>
          <p className="muted mt-0.5 text-sm">
            {dateText}
            {s.venueName ? ` · ${s.venueName}` : ""}
          </p>
          <p className="mt-1.5 text-[15px] font-semibold text-ink-900">
            {times
              ? t(times.assumed ? "timesAssumed" : "times", {
                  start: times.start,
                  end: times.end,
                  rt: times.runtime,
                })
              : t("noTime")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => writeMyShow(null)}
          className="chip shrink-0 text-xs"
          aria-label={t("remove")}
        >
          ✕ <span className="hidden sm:inline">{t("remove")}</span>
        </button>
      </div>
      {!past && (
        <div className="mt-3 rounded-xl bg-ink-50 px-3 py-2">
          <RoutePanel venue={s.venue} title={t("routeTitle")} />
        </div>
      )}
      {!past && (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <Link
            href={`/exit?event=${encodeURIComponent(s.id)}&date=${s.date}`}
            className={btn}
          >
            <Icon name="car" className="h-4 w-4 text-brand-600" /> {t("exit")}
          </Link>
          {seat && (
            <Link href={`/seats?venue=${seat}`} className={btn}>
              <Icon name="seat" className="h-4 w-4 text-brand-600" />{" "}
              {t("seats")}
            </Link>
          )}
          {/* 역→공연장 경로 저장본이 없는 공연장만 카카오맵 검색으로 */}
          {!venueAccess(s.venue) && (
            <a
              href={`https://map.kakao.com/link/search/${encodeURIComponent(`올림픽공원 ${s.venueName ?? ""}`.trim())}`}
              target="_blank"
              rel="noopener noreferrer"
              className={btn}
            >
              <Icon name="train" className="h-4 w-4 text-brand-600" />{" "}
              {t("route")} ↗
            </a>
          )}
          <button
            type="button"
            onClick={() =>
              downloadIcs(s, {
                url: `${location.origin}/events/${encodeURIComponent(s.id)}`,
                alarm: t("icsAlarm"),
                note: t("icsNote"),
              })
            }
            className={btn}
          >
            <Icon name="calendar" className="h-4 w-4 text-brand-600" />{" "}
            {t("calendar")}
          </button>
          <Link href={`/events/${encodeURIComponent(s.id)}`} className={btn}>
            <Icon name="info" className="h-4 w-4 text-brand-600" /> {t("info")}
          </Link>
        </div>
      )}
    </section>
  );
}
