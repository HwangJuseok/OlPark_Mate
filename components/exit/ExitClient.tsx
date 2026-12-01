"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Card } from "@/components/ui/Card";
import { FixtureNotice, SourceBadge } from "@/components/ui/SourceBadge";
import type { SourceMeta } from "@/lib/data/types";
import { VENUES } from "@/lib/data/venues";
import type { ExitPrediction, TripPlan } from "@/lib/tools/exit";
import { CourseView, type CourseData } from "@/components/cards/MoreViews";
import { CompareView, TripView } from "./ExitViews";
import { RoutePanel } from "@/components/map/RoutePanel";
import dynamic from "next/dynamic";

// recharts(차트 라이브러리)는 예보 결과가 나올 때만 필요 — 화면 진입 때 내려받지 않는다(D-073). 자리는 차트와 같은 높이
const WaitChart = dynamic(() => import("./WaitChart").then((m) => m.WaitChart), { loading: () => <div className="skeleton h-64 w-full" aria-hidden /> });
import { startTimesOn } from "@/lib/model/kopisSchedule";

export interface EventOption {
  id: string;
  title: string;
  date: string;
  venue?: string;
  /** KOPIS 요일별 시작 시각 문구(dtguidance)와 러닝타임 — 있으면 종료 예상 시각을 보여 준다 */
  schedule?: string;
  runtimeMin?: number;
}

const toClock = (min: number) =>
  `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export function ExitClient({
  events,
  today,
  initialVenue,
  initialDate,
  initialEventId,
  methodSlot,
}: {
  events: EventOption[];
  today: string;
  /** '내 공연' 카드에서 넘어오면 그 공연을 골라 둔다 */
  initialEventId?: string;
  initialVenue?: string;
  initialDate?: string;
  /** 왼쪽 열 맨 아래에 둘 카드(예측 방법) */
  methodSlot?: React.ReactNode;
}) {
  const t = useTranslations("exit");
  const lang = useLocale();
  const [eventId, setEventId] = useState<string>(initialEventId ?? "");
  const [venue, setVenue] = useState(initialVenue ?? "kspodome");
  const [date, setDate] = useState(initialDate ?? today);
  const [scale, setScale] = useState<"" | "small" | "medium" | "large">("");
  const [weather, setWeather] = useState<"" | "clear" | "rain">("");
  const [minute, setMinute] = useState(10);
  const [res, setRes] = useState<{
    pred: ExitPrediction;
    plan: TripPlan;
    sources: SourceMeta[];
  } | null>(null);
  const [err, setErr] = useState(false);
  const [course, setCourse] = useState<{
    data: CourseData;
    sources: SourceMeta[];
  } | null>(null);
  const bestMin = res?.pred.best.minute;
  useEffect(() => {
    if (!bestMin) return;
    // 기다리는 동안(추천 출발까지) 걸을 코스: 최소 30분
    fetch(
      `/api/tools/suggest_park_course?minutes=${Math.max(30, bestMin + 20)}&lang=${lang}`,
    )
      .then((r) => r.json())
      .then((j) => j.data && setCourse({ data: j.data, sources: j.sources }))
      .catch(() => {});
  }, [bestMin, lang]);

  useEffect(() => {
    const qs = new URLSearchParams({
      venue,
      event_date: date,
      minutes_after_end: String(minute),
      lang,
    });
    if (scale) qs.set("scale", scale);
    if (weather) qs.set("weather", weather);
    let alive = true;
    Promise.all([
      fetch(`/api/tools/predict_exit_wait?${qs}`).then((r) => r.json()),
      fetch(
        `/api/tools/plan_trip_home?${new URLSearchParams({ venue, event_date: date, lang })}`,
      ).then((r) => r.json()),
    ])
      .then(([p, tr]) => {
        if (!alive) return;
        if (p.error) throw new Error(p.error);
        setRes({ pred: p.data, plan: tr.data.plan, sources: p.sources });
        setErr(false);
      })
      .catch(() => alive && setErr(true));
    return () => {
      alive = false;
    };
  }, [venue, date, scale, weather, minute, lang]);

  const pickEvent = (id: string) => {
    setEventId(id);
    const e = events.find((x) => x.id === id);
    if (e) {
      setDate(e.date);
      if (e.venue) setVenue(e.venue);
    }
  };

  // 고른 공연의 그날 마지막 회차 시작 시각(KOPIS) + 러닝타임 → 종료 예상 시각
  const picked = events.find((x) => x.id === eventId);
  const starts = picked?.schedule ? startTimesOn(picked.schedule, date) : [];
  const showTime = starts.length
    ? (() => {
        const start = starts[starts.length - 1];
        const runtimeMin = picked?.runtimeMin ?? 150; // KOPIS 러닝타임이 없으면 모델과 같은 가정(2시간 30분)
        const endMin =
          +start.slice(0, 2) * 60 + +start.slice(3, 5) + runtimeMin;
        return {
          start,
          endMin,
          runtimeMin,
          assumedRuntime: !picked?.runtimeMin,
        };
      })()
    : null;

  const sel =
    "w-full rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-2 text-sm";
  // 넓은 화면(F-15): 왼쪽 [조건·비교·그래프·산책 코스], 오른쪽 [차 vs 지하철·지도·예측 방법] — 두 열의 높이가 비슷해지게 나눴다
  // (전에는 예측 방법 카드가 왼쪽 열 끝에서 남는 높이를 채워 카드 안에 큰 빈 공간이 생겼다).
  // 좁은 화면: 두 묶음을 풀어(contents) 한 줄로 세우고 order 로 순서를 정한다 — 비교(결과) → 조건 → 그래프 → 예측 방법 → 차 vs 지하철 → 지도 → 산책 코스
  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[3fr_2fr] lg:items-start lg:gap-6">
      <div className="contents min-w-0 lg:flex lg:flex-col lg:gap-6">
        {/* 결과를 맨 위에(2026-12-01 정돈): "지금 vs 25분 뒤"를 가장 크게, 입력 조건은 그 아래 */}
        {res && (
        <Card title={t("compare", { n: 25 })} icon="car" className="max-lg:order-1">
          <CompareView pred={res.pred} />
          <p className="muted mt-2 text-2xs">
            {t(`scaleLabel.${res.pred.scale}`)} ·{" "}
            {res.pred.dayType === "weekend" ? t("weekend") : t("weekday")} ·{" "}
            {t(res.pred.weather)}
            {res.pred.weatherFrom === "forecast"
              ? ` ${t("byForecast")}`
              : ""}
          </p>
        </Card>
        )}
        <Card className="max-lg:order-2">
          <label className="mb-1 block text-xs font-semibold" htmlFor="ev">
            {t("selectEvent")}
          </label>
          <select
            id="ev"
            className={sel}
            value={eventId}
            onChange={(e) => pickEvent(e.target.value)}
          >
            <option value="">— {t("custom")} —</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.date} · {e.title.slice(0, 48)}
              </option>
            ))}
          </select>
          {showTime && (
            <p className="mt-2 rounded-lg bg-brand-50 px-3 py-2 text-xs leading-relaxed text-ink-800">
              {t(showTime.assumedRuntime ? "showTimeAssumed" : "showTime", {
                start: showTime.start,
                end: toClock(showTime.endMin),
                rt: showTime.runtimeMin,
              })}
              {res
                ? ` ${t("leaveAt", { time: toClock(showTime.endMin + res.pred.best.minute) })}`
                : ""}
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div>
              <label
                className="mb-1 block text-xs font-semibold"
                htmlFor="venue"
              >
                {t("venue")}
              </label>
              <select
                id="venue"
                className={sel}
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
              >
                {VENUES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {lang === "ko" ? v.nameKo : v.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                className="mb-1 block text-xs font-semibold"
                htmlFor="date"
              >
                {t("date")}
              </label>
              <input
                id="date"
                type="date"
                className={sel}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div>
              <label
                className="mb-1 block text-xs font-semibold"
                htmlFor="scale"
              >
                {t("scale")}
              </label>
              <select
                id="scale"
                className={sel}
                value={scale}
                onChange={(e) => setScale(e.target.value as typeof scale)}
              >
                <option value="">{t("auto")}</option>
                {(["small", "medium", "large"] as const).map((s) => (
                  <option key={s} value={s}>
                    {t(`scaleLabel.${s}`)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold" htmlFor="wx">
                {t("weather")}
              </label>
              <select
                id="wx"
                className={sel}
                value={weather}
                onChange={(e) => setWeather(e.target.value as typeof weather)}
              >
                <option value="">{t("auto")}</option>
                <option value="clear">{t("clear")}</option>
                <option value="rain">{t("rain")}</option>
              </select>
            </div>
          </div>
          <label className="mt-3 block text-xs font-semibold" htmlFor="min">
            {t("later", { n: minute })}
          </label>
          <input
            id="min"
            type="range"
            min={10}
            max={90}
            step={5}
            value={minute}
            onChange={(e) => setMinute(+e.target.value)}
            className="w-full accent-brand-500"
          />
        </Card>

        {err && (
          <p
            role="alert"
            className="rounded-lg bg-[var(--bad-bg)] px-3 py-2 text-sm text-bad max-lg:order-2"
          >
            <Icon name="alert" className="inline h-4 w-4 align-[-3px]" /> {t("error")}
          </p>
        )}
        {res && (
          <>
            <Card title={t("chartTitle")} className="max-lg:order-4">
              <WaitChart
                minutes={res.pred.minutes}
                p50={res.pred.waitP50}
                p90={res.pred.waitP90}
                highlight={Math.round((minute + 10) / 10) * 10} /* 출구 도착 기준(차까지 10분 가정) */
              />
              <p className="muted mt-1 text-2xs">
                {t("group", { n: res.pred.n })}
              </p>
              <SourceBadge sources={res.sources} />
              {res.pred.basis === "synthetic" && (
                <p className="mt-2 rounded-lg bg-brand-50 px-2 py-1 text-xs text-brand-600">
                  {t("basisSynthetic")}
                </p>
              )}
              <FixtureNotice sources={[]} />
            </Card>
          </>
        )}
        {res && (
          <Card title={t("suggestCourse")} icon="tree" className="max-lg:order-8">
            {course ? (
              <>
                <CourseView data={course.data} />
                <SourceBadge sources={course.sources} />
                <FixtureNotice sources={course.sources} />
              </>
            ) : (
              <Link className="text-sm text-brand-600 underline" href="/chat">
                {t("suggestCourse")} ›
              </Link>
            )}
          </Card>
        )}
      </div>
      <div className="contents min-w-0 lg:flex lg:flex-col lg:gap-6">
        {res && (
          <>
            <Card id="transit" title={`${t("car")} vs ${t("subway")}`} icon="train" className="max-lg:order-6">
              <TripView plan={res.plan} />
            </Card>
            <Card title={t("routeMap")} icon="train" className="max-lg:order-7">
              <RoutePanel venue={venue} />
            </Card>
          </>
        )}
        {methodSlot && <div className="max-lg:order-5">{methodSlot}</div>}
      </div>
    </div>
  );
}
