"use client";

import { Icon } from "@/components/ui/Icon";
import { useLocale, useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";
import {
  downloadIcs,
  MY_SHOW_KEY,
  parseMyShow,
  showDates,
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

/** 공연 상세: 보러 가는 날을 골라 '내 공연'으로 저장 · 휴대폰 캘린더에 추가(.ics) */
export function MyShowActions({
  show,
  today,
}: {
  show: Omit<MyShow, "date">;
  today: string;
}) {
  const t = useTranslations("myshow");
  const locale = useLocale();
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const saved = parseMyShow(raw);
  const dates = showDates(show, today);
  const [date, setDate] = useState(
    saved?.id === show.id && dates.includes(saved.date) ? saved.date : dates[0],
  );
  if (!dates.length) return <p className="muted text-xs">{t("noDates")}</p>;
  const mine = saved?.id === show.id;
  const full: MyShow = { ...show, date: date ?? dates[0] };
  const fmt = (d: string) =>
    new Intl.DateTimeFormat(locale, {
      month: "numeric",
      day: "numeric",
      weekday: "short",
      timeZone: "UTC",
    }).format(new Date(`${d}T00:00:00Z`));
  return (
    <div className="space-y-2">
      {dates.length > 1 && (
        <label className="flex items-center gap-2 text-sm">
          <span className="shrink-0 font-semibold">{t("pickDate")}</span>
          <select
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              if (mine) writeMyShow({ ...show, date: e.target.value });
            }}
            className="min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1.5 text-sm"
          >
            {dates.map((d) => (
              <option key={d} value={d}>
                {fmt(d)}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={mine}
          onClick={() => writeMyShow(mine ? null : full)}
          className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${mine ? "border border-brand-600 bg-brand-50 text-brand-700" : "btn-primary"}`}
        >
          {mine ? t("saved") : t("save")}
        </button>
        <button
          type="button"
          onClick={() =>
            downloadIcs(full, {
              url: `${location.origin}/events/${encodeURIComponent(show.id)}`,
              alarm: t("icsAlarm"),
              note: t("icsNote"),
            })
          }
          className="chip px-4 py-2.5 text-sm"
        >
          <Icon name="calendar" className="inline h-4 w-4 align-[-3px]" /> {t("calendar")}
        </button>
      </div>
      <p className="muted text-2xs">{t("savedNote")}</p>
    </div>
  );
}
