"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";
import { MY_SHOW_KEY, parseMyShow, showDates, writeMyShow, type MyShow } from "@/lib/myshow";
import { performsOn } from "@/lib/model/kopisSchedule";
import { AskAi } from "./AskAi";

export type PickableShow = Omit<MyShow, "date">;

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
 * 홈 첫 화면 초록 영역(D-2, 2026-12-01 정돈): 제목 · 설명 한 줄 · AI에게 묻는 입력창 · 텍스트 링크 하나.
 *  - 저장한 공연이 없으면: "공연 보러 가요" + "보러 갈 공연 고르기 ›"(바텀시트에서 공연·날짜 선택 → '내 공연' 여정)
 *  - 저장한 공연이 있으면: 제목 = 공연 이름, 설명 = 날짜·공연장, 링크 = "여정 보기 ›"(아래 MyShowCard 로 이동). 입력창은 두 상태 모두 보인다.
 * 계단 없는 길 스위치는 홈에서 뺐다(길찾기·여정 카드의 스위치는 그대로, 저장값도 그대로). 저장은 이 브라우저에만 한다.
 */
export function GoToShow({ shows, today }: { shows: PickableShow[]; today: string }) {
  const t = useTranslations("journey.cta");
  const ts = useTranslations("journey.stepFree");
  const locale = useLocale();
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const dlg = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState<PickableShow | null>(null);
  const mine = parseMyShow(raw);

  const todays = shows.filter((s) => s.startDate <= today && (s.endDate ?? s.startDate) >= today && (!s.schedule || performsOn(s.schedule, today)));
  const upcoming = shows.filter((s) => !todays.includes(s) && showDates(s, today, 1).length).slice(0, 12);
  const fmt = (d: string) => new Intl.DateTimeFormat(locale, { month: "numeric", day: "numeric", weekday: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const choose = (s: PickableShow) => {
    const dates = showDates(s, today);
    if (!dates.length) return;
    if (dates.length === 1) return save(s, dates[0]);
    setPicked(s);
  };
  const save = (s: PickableShow, date: string) => {
    writeMyShow({ ...s, date });
    dlg.current?.close();
    setPicked(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const row = (s: PickableShow, sub: string) => (
    <li key={s.id}>
      <button type="button" onClick={() => choose(s)} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-ink-50 focus-visible:bg-ink-50">
                <span className="min-w-0">
          <span className="block truncate font-semibold text-ink-900">{s.title}</span>
          <span className="muted block text-xs">
            {sub}
            {s.venueName ? ` · ${s.venueName}` : ""}
          </span>
        </span>
      </button>
    </li>
  );

  const link = "tap mt-3 inline-flex min-h-11 items-center gap-1 text-base font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-white";
  return (
    <section className="card mb-6 bg-brand-solid p-5 text-white sm:p-6 lg:mb-8 lg:p-8" aria-labelledby="goto-title">
      <h2 id="goto-title" className="text-2xl font-bold tracking-tight lg:text-3xl">
        {mine ? mine.title : t("title")}
      </h2>
      {mine ? (
        <p className="mt-2 text-sm text-white lg:text-base">
          {fmt(mine.date)}
          {mine.venueName ? ` · ${mine.venueName}` : ""}
        </p>
      ) : (
        <p className="mt-2 text-sm text-white lg:text-base">
          <span className="sm:hidden">{t("subShort")}</span>
          <span className="hidden sm:inline">{t("sub")}</span>
        </p>
      )}
      <AskAi />
      {mine ? (
        <a href="#myshow" className={link}>
          {t("journey")} <Icon name="chevronRight" className="h-5 w-5" />
        </a>
      ) : (
        <button type="button" onClick={() => dlg.current?.showModal()} aria-haspopup="dialog" className={link}>
          {t("pick")} <Icon name="chevronRight" className="h-5 w-5" />
        </button>
      )}
      <dialog ref={dlg} className="sheet" aria-labelledby="goto-sheet-title" onClose={() => setPicked(null)}>
        <div className="max-h-[85dvh] overflow-y-auto p-5">
          <div className="mb-2 flex items-center justify-between">
            <h3 id="goto-sheet-title" className="text-lg font-bold text-ink-900">
              {picked ? t("chooseDate", { title: picked.title }) : t("pick")}
            </h3>
            <button type="button" onClick={() => dlg.current?.close()} className="tap min-h-11 rounded-xl bg-ink-50 px-4 text-sm font-semibold text-ink-900 hover:bg-ink-100">
              {t("close")}
            </button>
          </div>
          {picked ? (
            <ul className="flex flex-wrap gap-2">
              {showDates(picked, today).map((d) => (
                <li key={d}>
                  <button type="button" onClick={() => save(picked, d)} className="tap min-h-11 rounded-xl bg-ink-50 px-4 text-sm font-semibold text-ink-900 hover:bg-ink-100">
                    {fmt(d)}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <>
              {todays.length > 0 && (
                <>
                  <p className="muted mt-2 text-xs font-semibold">{t("today")}</p>
                  <ul>{todays.map((s) => row(s, t("today")))}</ul>
                </>
              )}
              {upcoming.length > 0 && (
                <>
                  <p className="muted mt-2 text-xs font-semibold">{t("upcoming")}</p>
                  <ul>{upcoming.map((s) => row(s, fmt(showDates(s, today, 1)[0])))}</ul>
                </>
              )}
              {!todays.length && !upcoming.length && <p className="muted text-sm">{t("none")}</p>}
            </>
          )}
          <p className="muted mt-3 text-xs">{t("note")}</p>
        </div>
      </dialog>
    </section>
  );
}
