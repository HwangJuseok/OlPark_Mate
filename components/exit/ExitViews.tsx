"use client";

import { useLocale, useTranslations } from "next-intl";
import { TRANSIT_HOME } from "@/lib/data/venueAccess";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { ExitPrediction, TripPlan } from "@/lib/tools/exit";

export function CompareView({ pred }: { pred: ExitPrediction }) {
  const t = useTranslations("exit");
  const save = pred.at.p50 - pred.later.p50;
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-xl bg-ink-50 p-3">
          <p className="muted text-xs">
            {t("minutesAfter", { n: pred.at.minute })}
          </p>
          <p className="text-2xl font-bold text-ink-900">
            {t("waitN", { n: pred.at.p50 })}
          </p>
          <p className="muted text-[11px]">
            {t("p90short", { n: pred.at.p90 })}
          </p>
        </div>
        <div className="rounded-xl bg-brand-50 p-3">
          <p className="muted text-xs">
            {t("minutesAfter", { n: pred.later.minute })}
          </p>
          <p className="text-2xl font-bold text-brand-600">
            {t("waitN", { n: pred.later.p50 })}
          </p>
          <p className="muted text-[11px]">
            {t("p90short", { n: pred.later.p90 })}
          </p>
        </div>
      </div>
      {save > 0 && (
        <p className="mt-2 text-center text-sm font-semibold text-ok">
          {t("saving", { n: save })}
        </p>
      )}
      <p className="mt-1 text-center text-sm">
        {t("best", { n: pred.best.minute })}
      </p>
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
            <p>♿ {t("stepFree", { min: plan.subway.stepFreeMin })}</p>
          )}
          {plan.subway.congestion && (
            <p>
              🚇{" "}
              {t("trainCrowd", {
                list: plan.subway.congestion
                  .map((c) => `${c.line}호선 ${c.pct}%`)
                  .join(" · "),
              })}
            </p>
          )}
        </div>
      )}
      {/* 계산 방법 한 줄 설명 (가정값 포함) */}
      <div className="space-y-1 rounded-xl bg-ink-50 px-3 py-2.5 text-xs leading-relaxed text-ink-700">
        <p className="font-semibold text-ink-800">{t("tripHowIntro")}</p>
        <p>🚗 {t("tripHowCar")}</p>
        <p>🚇 {t("tripHowSubway")}</p>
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
            <ul className="mt-2 divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] px-3 text-[13px]">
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
              <li className="muted py-1.5 text-[11px]">{t("realtimeNote")}</li>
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
  const dests = Object.entries(TRANSIT_HOME);
  if (!dests.length) return null;
  const mode = (m: string) =>
    m === "SUBWAY" ? "🚇" : m === "BUS" ? "🚌" : m === "WALK" ? "🚶" : "•";
  return (
    <details className="rounded-xl border border-[var(--line)] px-3 py-2">
      <summary className="cursor-pointer text-sm font-semibold text-ink-800">
        {t("transitTitle")}
      </summary>
      <ul className="mt-1 divide-y divide-[var(--line)]">
        {dests.map(([name, r]) => (
          <li key={name} className="py-2 text-sm">
            <p className="font-semibold text-ink-900">
              {name.endsWith("역") ? name : `${name}역`} ·{" "}
              {t("transitLine", {
                min: r.minutes,
                fare: (r.fare ?? 0).toLocaleString(),
                n: r.transfers ?? 0,
              })}
            </p>
            <p className="muted text-xs">
              {r.legs
                .filter((l) => l.mode !== "WALK")
                .map(
                  (l) =>
                    `${mode(l.mode)} ${l.route ?? ""} ${l.from ?? ""}→${l.to ?? ""} ${l.minutes}′`,
                )
                .join("  ·  ")}
            </p>
          </li>
        ))}
      </ul>
      <p className="muted text-[11px]">
        {t("transitNote", { date: dests[0][1].fetchedAt })}
      </p>
    </details>
  );
}
