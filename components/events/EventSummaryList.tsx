"use client";

import { Thumb } from "@/components/ui/Thumb";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { DecoratedEvent } from "@/lib/tools/events";
import type { Lang } from "@/lib/tools/types";
import { kopisAge, kopisBooking, kopisPrice, kopisSchedule } from "@/lib/i18n/kopisText";

/**
 * 캘린더에서 고른 날의 공연·행사 목록. 하나를 누르면 요약 창이 열리고,
 * 예매처·올림픽공원 공식 안내·공연 상세·출차 예보로 바로 갈 수 있다.
 * (제목만 있는 대관 기록처럼 상세 정보가 없는 항목은 누를 수 없는 줄로 보여 준다)
 */
export function EventSummaryList({
  events,
  titlesOnly,
  date,
}: {
  events: DecoratedEvent[];
  titlesOnly: string[];
  /** 캘린더에서 고른 날(출차 예보 연결용) */ date?: string;
}) {
  const t = useTranslations("event");
  const lang = useLocale() as Lang;
  const [open, setOpen] = useState<DecoratedEvent | null>(null);
  return (
    <>
      <ul className="space-y-1.5">
        {events.map((e) => (
          <li key={e.id}>
            <button
              type="button"
              onClick={() => setOpen(e)}
              className="flex w-full items-center gap-3 rounded-xl bg-ink-50 px-3 py-2 text-left hover:bg-ink-100"
            >
              {e.imageUrl ? (
                <Thumb
                  src={e.imageUrl}
                  width={36}
                  height={48}
                  className="h-12 w-9 shrink-0 rounded-md bg-ink-100 object-cover"
                />
              ) : (
                <span className="grid h-12 w-9 shrink-0 place-items-center rounded-md bg-[var(--card)] text-ink-600">
                  <Icon name="music" className="h-4 w-4" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink-900">
                  {e.title}
                </span>
                <span className="muted block truncate text-xs">
                  {e.venueName ?? t("unknownVenue")}
                  {e.schedule ? ` · ${kopisSchedule(e.schedule, lang)?.text}` : ""}
                </span>
              </span>
              <span aria-hidden className="muted">
                ›
              </span>
            </button>
          </li>
        ))}
        {titlesOnly.map((title, i) => (
          <li
            key={`t${i}`}
            className="rounded-xl bg-ink-50 px-3 py-2 text-sm font-medium text-ink-900"
          >
            {title}
          </li>
        ))}
      </ul>
      {open && (
        <EventSummary ev={open} date={date} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

function EventSummary({
  ev,
  date,
  onClose,
}: {
  ev: DecoratedEvent;
  date?: string;
  onClose: () => void;
}) {
  const t = useTranslations("event");
  const lang = useLocale() as Lang;
  const tc = useTranslations("common");
  const shown = (r?: { text: string; done: boolean }) => (r ? (r.done ? r.text : `${r.text} (${tc("original")})`) : undefined);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const row = (label: string, value?: React.ReactNode) =>
    value ? (
      <div className="flex gap-3 py-1.5">
        <dt className="muted w-20 shrink-0 text-xs">{label}</dt>
        <dd className="min-w-0 text-xs text-ink-900">{value}</dd>
      </div>
    ) : null;
  const period = `${ev.startDate}${ev.endDate && ev.endDate !== ev.startDate ? ` ~ ${ev.endDate}` : ""}`;
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(x) => {
        if (x.target === ref.current) ref.current?.close();
      }}
      aria-labelledby="ev-summary-title"
      className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-3xl bg-[var(--card)] p-0 text-[var(--fg)] shadow-2xl backdrop:bg-black/40"
    >
      <div className="max-h-[85dvh] overflow-y-auto p-6">
        <div className="flex gap-4">
          {ev.imageUrl && (
            <Thumb
              src={ev.imageUrl}
              width={104}
              height={144}
              className="h-36 w-26 shrink-0 rounded-xl bg-ink-100 object-cover"
            />
          )}
          <div className="min-w-0">
            {ev.genre && <p className="muted text-xs">{ev.genre}</p>}
            <h2
              id="ev-summary-title"
              className="mt-0.5 text-lg leading-snug font-bold tracking-tight text-ink-900"
            >
              {ev.title}
            </h2>
            <p className="mt-1 text-xs text-ink-700">{period}</p>
            <p className="text-xs text-ink-700">
              {ev.venueName ?? t("unknownVenue")}
            </p>
          </div>
        </div>
        <dl className="mt-4 divide-y divide-[var(--line)]">
          {row(t("time"), shown(kopisSchedule(ev.schedule, lang)) ?? ev.startTime)}
          {row(
            t("runtime"),
            ev.runtimeMin ? t("minutes", { n: ev.runtimeMin }) : undefined,
          )}
          {row(t("cast"), ev.cast)}
          {row(t("age"), shown(kopisAge(ev.age, lang)))}
          {row(t("price"), shown(kopisPrice(ev.price, lang)))}
        </dl>
        {/* 연동 버튼: 예매처 → 공식 안내 → 상세 → 출차 예보 */}
        <div className="mt-4 flex flex-wrap gap-2">
          {ev.booking?.map((b) => (
            <a
              key={b.url}
              href={b.url}
              target="_blank"
              rel="noreferrer"
              className="btn-primary rounded-xl px-3 py-2 text-sm"
            >
              {t("bookAt", { name: kopisBooking(b.name, lang) })} ↗
            </a>
          ))}
          {ev.url && (
            <a
              href={ev.url}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl bg-ink-50 px-3 py-2 text-sm font-semibold text-ink-800 hover:bg-ink-100"
            >
              {t("officialPage")} ↗
            </a>
          )}
          <Link
            href={`/events/${encodeURIComponent(ev.id)}`}
            className="rounded-xl bg-ink-50 px-3 py-2 text-sm font-semibold text-ink-800 hover:bg-ink-100"
          >
            {t("detailPage")} ›
          </Link>
          <Link
            href={`/exit?venue=${ev.venue ?? "kspodome"}&date=${date ?? ev.startDate}`}
            className="rounded-xl bg-ink-50 px-3 py-2 text-sm font-semibold text-ink-800 hover:bg-ink-100"
          >
            {t("exitForecast")} ›
          </Link>
        </div>
        {(ev.schedule || ev.price || ev.booking) && (
          <p className="muted mt-3 text-2xs">{t("kopisNote")}</p>
        )}
        <form method="dialog" className="mt-4">
          <button className="w-full rounded-xl bg-ink-50 py-3 text-sm font-semibold text-ink-900 hover:bg-ink-100">
            {tc("close")}
          </button>
        </form>
      </div>
    </dialog>
  );
}
