"use client";

import { useLocale, useTranslations } from "next-intl";
import { TRANSIT_HOME } from "@/lib/data/venueAccess";
import { useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { ExitPrediction, TripPlan } from "@/lib/tools/exit";

export function CompareView({ pred }: { pred: ExitPrediction }) {
  const t = useTranslations("exit");
  // 강조는 도구의 추천 기준(출발 분 + 대기가 작은 쪽)과 같은 타일에 — 초록 = 추천(D-076 E2). 값은 도구 출력 그대로
  const totalAt = pred.at.minute + pred.at.p50;
  const totalLater = pred.later.minute + pred.later.p50;
  const laterWins = totalLater < totalAt;
  const tile = (on: boolean) => `relative rounded-xl p-3 ${on ? "bg-brand-50" : "bg-ink-50"}`;
  const num = (on: boolean) => `text-3xl font-bold ${on ? "text-brand-600" : "text-ink-900"}`;
  const chip = <span className="chip absolute -top-2 right-2 !py-0 !text-2xs border-brand-500 text-brand-600">{t("recommendedChip")}</span>;
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className={tile(!laterWins)}>
          {!laterWins && chip}
          <p className="muted text-xs">
            {t("minutesAfter", { n: pred.at.minute })}
          </p>
          <p className={num(!laterWins)}>
            {t("waitN", { n: pred.at.p50 })}
          </p>
          <p className="muted text-2xs">
            {t("p90short", { n: pred.at.p90 })}
          </p>
          <p className="muted text-2xs">{t("arriveAt", { n: pred.at.arrive })}</p>
        </div>
        <div className={tile(laterWins)}>
          {laterWins && chip}
          <p className="muted text-xs">
            {t("minutesAfter", { n: pred.later.minute })}
          </p>
          <p className={num(laterWins)}>
            {t("waitN", { n: pred.later.p50 })}
          </p>
          <p className="muted text-2xs">
            {t("p90short", { n: pred.later.p90 })}
          </p>
          <p className="muted text-2xs">{t("arriveAt", { n: pred.later.arrive })}</p>
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-ink-700">
        {t("totals", { a: pred.at.minute, b: totalAt, c: pred.later.minute, d: totalLater })}
      </p>
      <p className="mt-1 text-center text-sm">
        {t("best", { n: pred.best.minute })}
      </p>
      <p className="muted mt-1 text-center text-2xs">
        {t("arrivalBasis", { walk: pred.walkToCarMin ?? 10 })}
      </p>
      <p className="muted text-center text-2xs">
        {t("evidence", { n: pred.n })}
      </p>
      {pred.nowcast && (
        <p className="mt-1 rounded-lg bg-brand-50 p-2 text-center text-xs">
          {t("nowcast", {
            at: pred.nowcast.input.at,
            n: pred.nowcast.total3h,
            lo: pred.nowcast.pi80[0],
            hi: pred.nowcast.pi80[1],
          })}
        </p>
      )}
      {pred.clearAt !== null && pred.clearAt > pred.at.minute && (
        <p className="muted text-center text-xs">
          {t("clearAt", { n: pred.clearAt })}
        </p>
      )}
    </div>
  );
}

export function TripView({ plan }: { plan: TripPlan }) {
  const t = useTranslations("exit");
  const ko = useLocale() === "ko";
  const [showRt, setShowRt] = useState(false);
  const row = (
    mode: "car" | "subway",
    icon: "car" | "train",
    total: number,
    detail: string,
  ) => (
    <div
      className={`flex items-center gap-3 rounded-xl border p-3 ${plan.recommend === mode ? "border-brand-500 bg-brand-50" : "border-[var(--line)]"}`}
    >
      <Icon name={icon} className="h-7 w-7 text-ink-700" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-1 text-sm font-semibold">
          {t(mode)}{" "}
          {plan.recommend === mode && (
            <span className="chip border-brand-500 text-brand-600">
              {t("rec")}
            </span>
          )}
        </p>
        <p className="text-base font-bold">{t("total", { n: total })}</p>
        <p className="muted text-xs">{detail}</p>
      </div>
    </div>
  );
  return (
    <div className="space-y-2">
      {row(
        "car",
        "car",
        plan.car.totalToExit,
        t("carDetail", { wait: plan.car.waitP50, p90: plan.car.waitP90 }),
      )}
      {row(
        "subway",
        "train",
        plan.subway.total,
        t(
          plan.subway.walkSource === "tmap"
            ? "subwayDetailTmap"
            : "subwayDetail",
          {
            st: ko ? plan.subway.station : plan.subway.stationEn,
            lines: plan.subway.lines,
            walk: plan.subway.walkMin,
            crowd: plan.subway.stationDelay,
            head: plan.subway.headwayWait,
          },
        ),
      )}
      {(plan.subway.stepFreeMin !== undefined || plan.subway.congestion) && (
        <div className="space-y-0.5 px-1 text-xs text-ink-800">
          {plan.subway.stepFreeMin !== undefined && (
            <p>
              <Icon name="access" className="mr-1 inline h-4 w-4 align-[-3px]" />
              {t("stepFree", { min: plan.subway.stepFreeMin })}
            </p>
          )}
          {plan.subway.congestion && (
            <p>
              <Icon name="train" className="inline h-4 w-4 align-[-3px]" />{" "}
              {t("trainCrowd", {
                list: plan.subway.congestion
                  .map((c) => `${t("lineName", { line: c.line })} ${c.pct}%`)
                  .join(" · "),
              })}
            </p>
          )}
        </div>
      )}
      {/* 계산 방법 한 줄 설명 (가정값 포함) */}
      <div className="space-y-1 rounded-xl bg-ink-50 px-3 py-2.5 text-xs leading-relaxed text-ink-700">
        <p className="font-semibold text-ink-800">{t("tripHowIntro")}</p>
        <p><Icon name="car" className="inline h-4 w-4 align-[-3px]" /> {t("tripHowCar")}</p>
        <p><Icon name="train" className="inline h-4 w-4 align-[-3px]" /> {t("tripHowSubway")}</p>
        <p className="muted">{t("tripHowNote")}</p>
      </div>
      <TransitHomeList />
      {plan.subway.realtime?.length ? (
        <div>
          <button
            type="button"
            onClick={() => setShowRt(!showRt)}
            aria-expanded={showRt}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] px-3 py-2 text-sm font-semibold text-ink-800 hover:bg-ink-50"
          >
            <Icon name="train" className="h-4 w-4 text-brand-500" />
            {showRt ? t("hideRealtime") : t("showRealtime")}
          </button>
          {showRt && (
            <ul className="mt-2 divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] px-3 text-xs">
              {plan.subway.realtime.slice(0, 6).map((r, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <span className="min-w-0 text-ink-800">{r.line}</span>
                  <span className="shrink-0 font-semibold text-brand-600">
                    {r.msg}
                  </span>
                </li>
              ))}
              <li className="muted py-1.5 text-2xs">{t("realtimeNote")}</li>
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** 올림픽공원역에서 주요 목적지까지 대중교통(TMAP, 한 번 계산해 저장 — 실행 중 호출 없음) */
function TransitHomeList() {
  const t = useTranslations("exit");
  const dlg = useRef<HTMLDialogElement>(null);
  const [sort, setSort] = useState<"time" | "fare" | "transfers">("time");
  const dests = Object.entries(TRANSIT_HOME);
  if (!dests.length) return null;
  const mode = (m: string) =>
    m === "SUBWAY" ? <Icon name="train" className="inline h-4 w-4 align-[-3px]" /> : m === "BUS" ? <Icon name="bus" className="inline h-4 w-4 align-[-3px]" /> : m === "WALK" ? <Icon name="walk" className="inline h-4 w-4 align-[-3px]" /> : "•";
  const key = (r: (typeof dests)[number][1]) =>
    sort === "time"
      ? r.minutes
      : sort === "fare"
        ? (r.fare ?? Infinity)
        : (r.transfers ?? 9);
  const sorted = [...dests].sort(
    (a, b) => key(a[1]) - key(b[1]) || a[1].minutes - b[1].minutes,
  );
  const fastest = [...dests]
    .sort((a, b) => a[1].minutes - b[1].minutes)
    .slice(0, 3);
  const label = (name: string) => (name.endsWith("역") ? name : `${name}역`);
  return (
    <>
      <button
        type="button"
        onClick={() => dlg.current?.showModal()}
        aria-haspopup="dialog"
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--line)] px-3 py-2.5 text-left hover:bg-ink-50"
      >
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-ink-800">
            {t("transitTitle")}
          </span>
          <span className="muted block truncate text-xs">
            {fastest.map(([n, r]) => `${label(n)} ${r.minutes}′`).join(" · ")} …
          </span>
        </span>
        <span className="shrink-0 text-xs font-semibold text-brand-700">
          {t("transitOpen", { n: dests.length })}
        </span>
      </button>
      <dialog
        ref={dlg}
        aria-labelledby="transit-title"
        onClick={(e) => {
          if (e.target === dlg.current) dlg.current?.close(); // 바깥(배경)을 누르면 닫기
        }}
        className="m-auto max-h-[85dvh] w-[min(100%-1.5rem,34rem)] overflow-hidden rounded-2xl bg-[var(--card)] p-0 text-ink-900 backdrop:bg-black/45"
      >
        <div className="flex max-h-[85dvh] flex-col">
          <div className="border-b border-[var(--line)] p-4 pb-3">
            <div className="flex items-center justify-between gap-3">
              <h2 id="transit-title" className="text-base font-bold">
                {t("transitTitle")}
              </h2>
              <button
                type="button"
                onClick={() => dlg.current?.close()}
                className="chip shrink-0 px-3 py-1.5 text-sm"
              >
                <Icon name="close" className="inline h-4 w-4 align-[-3px]" /> {t("transitClose")}
              </button>
            </div>
            <div
              role="radiogroup"
              aria-label={t("transitSort")}
              className="mt-3 flex flex-wrap gap-1.5"
            >
              {(["time", "fare", "transfers"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={sort === k}
                  onClick={() => setSort(k)}
                  className={`chip px-3 py-1.5 text-xs ${sort === k ? "btn-primary border-transparent" : ""}`}
                >
                  {t(`transitSort_${k}`)}
                </button>
              ))}
            </div>
          </div>
          <ul
            tabIndex={0}
            aria-label={t("transitTitle")}
            className="divide-y divide-[var(--line)] overflow-y-auto px-4"
          >
            {sorted.map(([name, r]) => (
              <li key={name} className="py-2.5 text-sm">
                <p className="font-semibold text-ink-900">
                  {label(name)} ·{" "}
                  {t("transitLine", {
                    min: r.minutes,
                    fare: (r.fare ?? 0).toLocaleString(),
                    n: r.transfers ?? 0,
                  })}
                </p>
                <p className="muted text-xs leading-relaxed">
                  {r.legs
                    .filter((l) => l.mode !== "WALK")
                    .map((l, k) => (
                      <span key={k}>
                        {k > 0 && "  ·  "}
                        {mode(l.mode)} {`${l.route ?? ""} ${l.from ?? ""}→${l.to ?? ""} ${l.minutes}′`}
                      </span>
                    ))}
                </p>
              </li>
            ))}
          </ul>
          <p className="muted border-t border-[var(--line)] px-4 py-2 text-2xs">
            {t("transitNote", { date: dests[0][1].fetchedAt })}
          </p>
        </div>
      </dialog>
    </>
  );
}
