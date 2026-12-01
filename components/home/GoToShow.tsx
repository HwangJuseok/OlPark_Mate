"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";
import { MY_SHOW_KEY, parseMyShow, showDates, writeMyShow, type MyShow } from "@/lib/myshow";
import { performsOn } from "@/lib/model/kopisSchedule";
import { AskAi } from "./AskAi";
import { daysBetween, type Upcoming } from "@/lib/home/upcoming";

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
 * 홈 첫 화면 초록 영역(D-2, 2026-12-01 정돈).
 *  - 왼쪽(좁은 화면은 위): 제목 "공연 보러 가요" · 설명 한 줄 · AI에게 묻는 입력창 · "보러 갈 공연 고르기 ›"(공연 선택 시트)
 *  - 오른쪽(넓은 화면, 약 60:40): '다가오는 공연' 카드 하나 — 홈이 이미 받은 공연 목록에서 고른 한 건(lib/home/upcoming.ts).
 *    "이 공연 준비하기 ›"는 공연 선택 시트와 같은 흐름(choose)을 그 공연으로 연다: 공연일이 하나면 바로 '내 공연'에 저장, 여럿이면 날짜 고르기.
 *  - 좁은 화면: 입력창 아래 한 줄짜리 행(행 전체가 같은 동작) + "다른 공연 고르기 ›". 저장한 공연 행은 작은 글자 줄 앞에 '내 공연 · '를 붙여 다가오는 공연과 구분한다.
 *  - '내 공연'을 저장했으면 같은 자리에 저장한 공연(라벨 '내 공연')과 "여정 보기 ›"(아래 여정 카드 #myshow). 왼쪽 제목·설명은 기본 문구.
 *  - 보여 줄 공연이 없으면 카드를 숨기고 입력창 최대 폭을 약 760px로 넓힌다.
 * 카드 배경: 흰 글자 대비 4.5:1 을 지키려고 초록 위에 어두운 반투명(검정 14%)을 쓴다 — 흰색 14%는 대비가 약 3.8:1 로 떨어진다.
 * 계단 없는 길 스위치는 홈에서 뺐다(길찾기·여정 카드의 스위치와 저장값은 그대로). 저장은 이 브라우저에만 한다.
 */
export function GoToShow({ shows, today, next }: { shows: PickableShow[]; today: string; next: Upcoming | null }) {
  const t = useTranslations("journey.cta");
  const tm = useTranslations("myshow");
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
  // '이 공연 준비하기': 시트 밖에서 같은 흐름 — 날짜가 여럿이면 시트를 그 공연의 날짜 고르기로 연다
  const prepare = (s: PickableShow) => {
    if (showDates(s, today).length > 1) dlg.current?.showModal();
    choose(s);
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
  // 오른쪽 카드(좁은 화면은 행)에 보일 공연: 저장한 공연이 있으면 그것, 없으면 다가오는 공연
  const feat = mine
    ? { saved: true, title: mine.title, date: mine.date, venueName: mine.venueName, days: daysBetween(today, mine.date) }
    : next
      ? { saved: false, title: next.show.title, date: next.date, venueName: next.show.venueName, days: next.days }
      : null;
  const badge = feat ? (feat.days < 0 ? tm("past") : feat.days === 0 ? t("today") : t("dday", { n: feat.days })) : "";
  const when = feat ? `${fmt(feat.date)}${feat.venueName ? ` · ${feat.venueName}` : ""}` : "";
  const label = feat ? (feat.saved ? tm("title") : t("next")) : "";
  const action = feat ? (feat.saved ? t("journey") : t("prepare")) : "";
  const aria = feat ? [label, feat.title, badge, when, action].join(", ") : "";
  const act = () => {
    if (next && !mine) prepare(next.show);
  };
  const pill = "shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-brand-solid";
  const panel = "rounded-2xl bg-black/[0.14] text-white";
  return (
    <section className="card mb-6 bg-brand-solid p-5 text-white sm:p-6 lg:mb-8 lg:p-9" aria-labelledby="goto-title">
      <div className={feat ? "lg:grid lg:grid-cols-[3fr_2fr] lg:items-center lg:gap-10" : ""}>
        <div className="min-w-0">
          <h2 id="goto-title" className="text-2xl font-bold tracking-tight lg:text-3xl">
            {t("title")}
          </h2>
          <p className="mt-2 text-sm text-white lg:text-base">
            <span className="sm:hidden">{t("subShort")}</span>
            <span className="hidden sm:inline">{t("sub")}</span>
          </p>
          <AskAi wide={!feat} />
          {/* 좁은 화면: 입력창 아래 한 줄짜리 '다가오는 공연'(또는 '내 공연') 행 — 행 전체가 카드 링크와 같은 동작 */}
          {feat && (
            <div className="mt-3 lg:hidden" data-feature="row">
              {feat.saved ? (
                <a href="#myshow" aria-label={aria} className={`tap flex min-h-14 items-center gap-3 px-3 py-2 ${panel} focus-visible:outline-white`}>
                  <FeatRow badge={badge} title={feat.title} when={`${label} · ${when}`} pill={pill} />
                </a>
              ) : (
                <button type="button" onClick={act} aria-label={aria} aria-haspopup="dialog" className={`tap flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left ${panel} focus-visible:outline-white`}>
                  <FeatRow badge={badge} title={feat.title} when={when} pill={pill} />
                </button>
              )}
            </div>
          )}
          <button type="button" onClick={() => dlg.current?.showModal()} aria-haspopup="dialog" data-pick className={link}>
            {feat ? (
              <>
                <span className="lg:hidden">{t("other")}</span>
                <span className="hidden lg:inline">{t("pick")}</span>
              </>
            ) : (
              t("pick")
            )}
            <Icon name="chevronRight" className="h-5 w-5" />
          </button>
        </div>
        {/* 넓은 화면: 오른쪽 '다가오는 공연'(또는 '내 공연') 카드 */}
        {feat && (
          <div className={`hidden p-5 lg:block ${panel}`} data-feature="card">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-white">{label}</p>
              <span className={pill}>{badge}</span>
            </div>
            <p className="mt-2 line-clamp-2 text-[17px] leading-snug font-bold text-white">{feat.title}</p>
            <p className="mt-1 truncate text-sm text-white">{when}</p>
            <div className="mt-4 border-t border-white/30 pt-1">
              {feat.saved ? (
                <a href="#myshow" aria-label={aria} className={link}>
                  {action} <Icon name="chevronRight" className="h-5 w-5" />
                </a>
              ) : (
                <button type="button" onClick={act} aria-label={aria} aria-haspopup="dialog" className={link}>
                  {action} <Icon name="chevronRight" className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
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

/** 좁은 화면 행의 내용: 왼쪽 D-day 배지 · 가운데 공연 이름(1줄) + 날짜·공연장 · 오른쪽 꺾쇠 */
function FeatRow({ badge, title, when, pill }: { badge: string; title: string; when: string; pill: string }) {
  return (
    <>
      <span className={pill}>{badge}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-bold text-white">{title}</span>
        <span className="block truncate text-xs text-white">{when}</span>
      </span>
      <Icon name="chevronRight" className="h-5 w-5 shrink-0" />
    </>
  );
}
