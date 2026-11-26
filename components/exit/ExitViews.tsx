"use client";

import { useLocale, useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";
import type { ExitPrediction, TripPlan } from "@/lib/tools/exit";

export function CompareView({ pred }: { pred: ExitPrediction }) {
  const t = useTranslations("exit");
  const save = pred.at.p50 - pred.later.p50;
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-xl bg-navy-50 p-3">
          <p className="muted text-xs">{t("minutesAfter", { n: pred.at.minute })}</p>
          <p className="text-2xl font-bold text-navy-900">{t("wait")} {pred.at.p50}′</p>
          <p className="muted text-[11px]">p90 {pred.at.p90}′</p>
        </div>
        <div className="rounded-xl bg-orange-50 p-3">
          <p className="muted text-xs">{t("minutesAfter", { n: pred.later.minute })}</p>
          <p className="text-2xl font-bold text-orange-600">{t("wait")} {pred.later.p50}′</p>
          <p className="muted text-[11px]">p90 {pred.later.p90}′</p>
        </div>
      </div>
      {save > 0 && <p className="mt-2 text-center text-sm font-semibold text-ok">{t("saving", { n: save })}</p>}
      <p className="mt-1 text-center text-sm">{t("best", { n: pred.best.minute })}</p>
      {pred.clearAt !== null && pred.clearAt > pred.at.minute && <p className="muted text-center text-xs">{t("clearAt", { n: pred.clearAt })}</p>}
    </div>
  );
}

export function TripView({ plan }: { plan: TripPlan }) {
  const t = useTranslations("exit");
  const ko = useLocale() === "ko";
  const row = (mode: "car" | "subway", icon: "car" | "train", total: number, detail: string) => (
    <div className={`flex items-center gap-3 rounded-xl border p-3 ${plan.recommend === mode ? "border-orange-500 bg-orange-50" : "border-[var(--line)]"}`}>
      <Icon name={icon} className="h-7 w-7 text-navy-700" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-1 text-sm font-semibold">
          {t(mode)} {plan.recommend === mode && <span className="chip border-orange-500 text-orange-600">{t("rec")}</span>}
        </p>
        <p className="text-base font-bold">{t("total", { n: total })}</p>
        <p className="muted text-xs">{detail}</p>
      </div>
    </div>
  );
  return (
    <div className="space-y-2">
      {row("car", "car", plan.car.totalToExit, `10′ + ${t("wait")} ${plan.car.waitP50}′ (p90 ${plan.car.waitP90}′)`)}
      {row("subway", "train", plan.subway.total, `${ko ? plan.subway.station : plan.subway.stationEn} (${plan.subway.lines}) · 🚶${plan.subway.walkMin}′ + ${plan.subway.stationDelay}′ + ${plan.subway.headwayWait}′`)}
      {plan.subway.realtime?.length ? (
        <ul className="muted text-xs">
          {plan.subway.realtime.slice(0, 4).map((r, i) => (
            <li key={i}>
              🚇 {r.line} · {r.msg}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
