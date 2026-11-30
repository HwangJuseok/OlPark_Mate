import { MonthArg } from "./args";
import { z } from "zod";
import { adapters } from "@/lib/data";
import type {
  EventItem,
  OperationsMonth,
  RentalItem,
  SourceMeta,
} from "@/lib/data/types";
import { VENUE_MAP } from "@/lib/data/venues";
import { dayType, monthDays, todayKST } from "@/lib/time";
import { LangSchema } from "./events";
import { defineTool, L } from "./types";
import { performsOn } from "@/lib/model/kopisSchedule";

/**
 * 붐빔 지수 (0~100) — 설명 가능한 가산 점수 (docs/model.md '붐빔 지수' 절, 가중치는 가정값)
 *   행사 점수: 대규모 35 / 중규모 20 / 소규모 10 / 장소 미상 15 (하루 합산, 최대 60)
 *   요일 점수: 주말·공휴일 +15
 *   계절 점수: 운영현황 월별 입장객 / 연평균 → (비율-1)×30 (±15 범위)
 */
export interface CrowdDay {
  date: string;
  score: number;
  level: "low" | "mid" | "high";
  events: { title: string; venue?: string }[];
  parts: { events: number; weekend: number; season: number };
}

const W = {
  large: 35,
  medium: 20,
  small: 10,
  unknown: 15,
  weekend: 15,
  seasonK: 30,
};

/** 계절성: 월별주차현황(data.go.kr 실측, 올림픽공원) 우선, 없으면 운영현황 입장객 */
function seasonFromParking(
  rows: { year: number; month: number; place: string; cars: number }[],
): Record<number, number> | null {
  const park = rows.filter((r) => r.place.includes("올림픽") && r.cars > 0);
  if (park.length < 12) return null;
  const by: Record<number, number[]> = {};
  park.forEach((r) => (by[r.month] ??= []).push(r.cars));
  const avg = Object.fromEntries(
    Object.entries(by).map(([m, v]) => [
      m,
      v.reduce((a, b) => a + b, 0) / v.length,
    ]),
  );
  const mean =
    Object.values(avg).reduce((a, b) => a + b, 0) / Object.values(avg).length;
  return Object.fromEntries(
    Object.entries(avg).map(([m, v]) => [Number(m), v / mean]),
  );
}

function seasonFactors(ops: OperationsMonth[]): Record<number, number> {
  const park = ops.filter((o) => o.site === "올림픽공원" && o.visitors);
  const byMonth: Record<number, number[]> = {};
  park.forEach((o) => (byMonth[o.month] ??= []).push(o.visitors!));
  const avg = Object.fromEntries(
    Object.entries(byMonth).map(([m, v]) => [
      m,
      v.reduce((a, b) => a + b, 0) / v.length,
    ]),
  );
  const mean =
    Object.values(avg).reduce((a, b) => a + b, 0) /
    (Object.values(avg).length || 1);
  return Object.fromEntries(
    Object.entries(avg).map(([m, v]) => [Number(m), mean ? v / mean : 1]),
  );
}

export async function crowdForDates(
  dates: string[],
): Promise<{ days: CrowdDay[]; sources: SourceMeta[] }> {
  const [ev, en, rt, ops, mp, up, kp] = await Promise.all([
    adapters.events.load(),
    adapters.eventsEn.load(),
    adapters.rentals.load(),
    adapters.operations.load(),
    adapters.monthlyParking.load(),
    adapters.perf.load(),
    adapters.kopis.load(),
  ]);
  const fromParking = seasonFromParking(
    mp.items as { year: number; month: number; place: string; cars: number }[],
  );
  const sf = fromParking ?? seasonFactors(ops.items);
  const seasonSource = fromParking ? mp.source : ops.source;
  // 대관정보 API 는 날짜가 없어(실제 호출 확인) 날짜가 있는 항목만 사용
  const all = [
    ...ev.items,
    ...en.items,
    ...up.items,
    ...kp.items,
    ...rt.items,
  ].filter(
    (e): e is (EventItem | RentalItem) & { startDate: string } => !!e.startDate,
  );
  const days = dates.map((date) => {
    const todays = all.filter(
      (e) =>
        e.startDate <= date &&
        (e.endDate ?? e.startDate) >= date &&
        performsOn("schedule" in e ? e.schedule : undefined, date),
    ); // 휴연일은 빼기
    const uniq = new Map<string, EventItem | RentalItem>();
    // 같은 공연 한 번만: 공연장+기간이 같으면 같은 공연(KOPIS·공연정보 통합은 제목 표기가 다름), 그 외는 제목(한글 포함)
    todays.forEach((e) =>
      uniq.set(
        e.venue && e.startDate
          ? `${e.venue}|${e.startDate}`
          : e.title
              .toLowerCase()
              .replace(/[^\p{L}\p{N}]/gu, "")
              .slice(0, 20),
        e,
      ),
    );
    let evScore = 0;
    for (const e of uniq.values()) {
      const v = e.venue ? VENUE_MAP[e.venue] : undefined;
      // 한 달 넘게 매일 하는 장기 공연(연극·뮤지컬 오픈런)은 하루 관객이 적어 소규모로 센다
      const long =
        e.startDate &&
        e.endDate &&
        (Date.parse(e.endDate) - Date.parse(e.startDate)) / 864e5 > 30;
      evScore += long ? W.small : v ? W[v.scale] : W.unknown;
    }
    evScore = Math.min(60, evScore);
    const weekend = dayType(date) === "weekend" ? W.weekend : 0;
    const season = Math.max(
      -15,
      Math.min(
        15,
        Math.round(((sf[Number(date.slice(5, 7))] ?? 1) - 1) * W.seasonK),
      ),
    );
    const score = Math.max(0, Math.min(100, 20 + evScore + weekend + season));
    return {
      date,
      score,
      level: (score < 40
        ? "low"
        : score < 65
          ? "mid"
          : "high") as CrowdDay["level"],
      events: [...uniq.values()].map((e) => ({
        title: e.title,
        venue: e.venue,
      })),
      parts: { events: evScore, weekend, season },
    };
  });
  return {
    days,
    sources: [up.source, ev.source, en.source, rt.source, seasonSource],
  };
}

export const getCrowdCalendar = defineTool({
  name: "get_crowd_calendar",
  title: "붐빔 캘린더",
  description:
    "대관·공연·운영현황 데이터를 합쳐 월간 날짜별 붐빔 지수(0~100)와 근거를 반환합니다. Monthly crowd index per day from rentals, events and operations data.",
  input: z.object({
    month: MonthArg.optional().describe("YYYY-MM, 기본값 이번 달"),
    lang: LangSchema,
  }),
  async run({ month, lang }) {
    const m = month ?? todayKST().slice(0, 7);
    const { days, sources } = await crowdForDates(monthDays(m));
    const { loadCityCrowd } = await import("@/lib/data/seoul");
    const city = m === todayKST().slice(0, 7) ? await loadCityCrowd() : null;
    if (city) sources.push(city.source);
    const top = [...days].sort((a, b) => b.score - a.score).slice(0, 3);
    const summary = L(lang, {
      ko: `${m}에 가장 붐빌 것 같은 날은 ${top.map((d) => `${d.date}(${d.score})`).join(", ")}이에요.`,
      en: `${m} busiest days: ${top.map((d) => `${d.date} (${d.score})`).join(", ")}`,
      ja: `${m} 混雑予想上位: ${top.map((d) => `${d.date}(${d.score})`).join("、")}`,
      zh: `${m} 预计最拥挤: ${top.map((d) => `${d.date}(${d.score})`).join("，")}`,
    });
    const live = city
      ? L(lang, {
          ko: ` 지금 올림픽공원에는 ${city.data.min.toLocaleString()}~${city.data.max.toLocaleString()}명이 있어 ${city.data.level} 상태예요(서울시 실시간 도시데이터).`,
          en: ` Live crowd now: ${city.data.level} (${city.data.min}–${city.data.max} people, Seoul city data).`,
          ja: ` 現在の混雑: ${city.data.level}(ソウル市リアルタイム都市データ)。`,
          zh: ` 当前人流: ${city.data.level}(首尔市实时城市数据)。`,
        })
      : "";
    return {
      data: { month: m, days, weights: W, live: city?.data ?? null },
      sources,
      summary: summary + live,
      card: "crowd",
    };
  },
});
