"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";
import { STEP_FREE_ICON, Switch } from "@/components/ui/Switch";
import { useStepFree } from "@/lib/map/useStepFree";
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
 * 홈 첫 화면의 행동 문구(D-2): "공연 보러 가요" → 바텀시트에서 공연·날짜 선택 → '내 공연' 여정(MyShowCard).
 * 저장한 공연이 있으면 여정 카드가 대신 보이므로 이 블록은 숨는다. 저장은 이 브라우저에만 한다.
 */
export function GoToShow({ shows, today }: { shows: PickableShow[]; today: string }) {
  const t = useTranslations("journey.cta");
  const ts = useTranslations("journey.stepFree");
  const locale = useLocale();
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const dlg = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState<PickableShow | null>(null);
  const [stepFree, setStepFree] = useStepFree();
  if (parseMyShow(raw)) return null;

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
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
          <Icon name="music" className="h-5 w-5" />
        </span>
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

  return (
    <section className="card mb-3 bg-brand-solid p-5 text-white lg:mb-4 lg:p-6" aria-labelledby="goto-title">
      <h2 id="goto-title" className="text-2xl font-bold tracking-tight lg:text-3xl">
        {t("title")}
      </h2>
      <p className="mt-1 text-sm text-white lg:text-base">{t("sub")}</p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-stretch">
        <button type="button" onClick={() => dlg.current?.showModal()} aria-haspopup="dialog" className="flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-base font-bold text-brand-solid shadow-card hover:bg-brand-50">
          <Icon name="music" className="h-5 w-5" /> {t("pick")}
        </button>
        {/* 계단 없는 길 선택: 옆 버튼과 같은 높이·모서리의 스위치(F-16) */}
        <Switch checked={stepFree} onChange={setStepFree} label={ts("label")} icon={STEP_FREE_ICON} tone="brand" size="lg" />
      </div>
      {/* AI에게 바로 묻기: 주 행동(위 두 버튼) 아래 줄. 보내면 /chat?q= 로 가서 바로 답을 받는다 */}
      <AskAi />
      <dialog ref={dlg} className="sheet" aria-labelledby="goto-sheet-title" onClose={() => setPicked(null)}>
        <div className="max-h-[85dvh] overflow-y-auto p-5">
          <div className="mb-2 flex items-center justify-between">
            <h3 id="goto-sheet-title" className="text-lg font-bold text-ink-900">
              {picked ? t("chooseDate", { title: picked.title }) : t("pick")}
            </h3>
            <button type="button" onClick={() => dlg.current?.close()} className="chip">
              {t("close")}
            </button>
          </div>
          {picked ? (
            <ul className="flex flex-wrap gap-2">
              {showDates(picked, today).map((d) => (
                <li key={d}>
                  <button type="button" onClick={() => save(picked, d)} className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm font-semibold text-ink-900 hover:bg-ink-50">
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
