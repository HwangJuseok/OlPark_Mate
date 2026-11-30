import { DateArg } from "./args";
import { z } from "zod";
import { loadWeather } from "@/lib/data/weather";
import { inferVenue, VENUE_MAP, VENUES } from "@/lib/data/venues";
import {
  STATION_EN,
  stationCongestion,
  venueAccess,
} from "@/lib/data/venueAccess";
import { loadExitModel, modelSources } from "@/lib/model/load";
import type { DayKind, Scale, Weather } from "@/lib/model/types";
import { dayType, todayKST } from "@/lib/time";
import { LangSchema } from "./events";
import { stationNameFull } from "@/lib/map/stationNames";
import { defineTool, L, type Lang } from "./types";

/**
 * 공연장 → 가까운 지하철역·도보시간. 도보시간은 공원 안내지도 기준 대략값(가정, docs/model.md).
 * 역 정보: 올림픽공원역(5·9호선), 몽촌토성역(8호선), 한성백제역(9호선) — SPEC 3.2
 */
export const STATION_WALK: Record<
  string,
  { station: string; stationEn: string; lines: string; walkMin: number }
> = {
  kspodome: {
    station: "올림픽공원역",
    stationEn: "Olympic Park Stn",
    lines: "5·9",
    walkMin: 10,
  },
  arena: {
    station: "올림픽공원역",
    stationEn: "Olympic Park Stn",
    lines: "5·9",
    walkMin: 8,
  },
  olympichall: {
    station: "몽촌토성역",
    stationEn: "Mongchontoseong Stn",
    lines: "8",
    walkMin: 12,
  },
  muselive: {
    station: "몽촌토성역",
    stationEn: "Mongchontoseong Stn",
    lines: "8",
    walkMin: 12,
  },
  woori: {
    station: "몽촌토성역",
    stationEn: "Mongchontoseong Stn",
    lines: "8",
    walkMin: 10,
  },
  lawn88: {
    station: "한성백제역",
    stationEn: "Hanseong Baekje Stn",
    lines: "9",
    walkMin: 12,
  },
  waterstage: {
    station: "몽촌토성역",
    stationEn: "Mongchontoseong Stn",
    lines: "8",
    walkMin: 10,
  },
};
/** 대규모 공연 직후 역 혼잡으로 인한 승강장 진입 지연(가정, 분) + 평균 배차대기(가정) */
const STATION_DELAY: Record<Scale, number> = { small: 2, medium: 5, large: 12 };
const HEADWAY_WAIT = 4;

/** 이름·id 로 공연장을 찾는다(못 찾으면 undefined) */
export function matchVenue(v?: string) {
  if (!v) return undefined;
  return VENUE_MAP[v] ?? inferVenue(v) ?? VENUES.find((x) => x.nameEn.toLowerCase() === v.toLowerCase());
}
export function resolveVenue(v?: string) {
  return matchVenue(v) ?? VENUE_MAP.kspodome;
}
/**
 * 공연장 이름을 못 알아봤을 때 답 앞에 붙이는 말(최종 점검 2-3). 전에는 아무 말 없이 KSPO DOME 값으로 답해 다른 공연장 답으로 오해할 수 있었다.
 * 알아본 이름·빈 값이면 빈 문자열(기존 답 그대로).
 */
export function venueFallbackNote(v: string | undefined, lang: Lang): string {
  if (!v || matchVenue(v)) return "";
  const shown = v.slice(0, 40);
  return L(lang, {
    ko: `'${shown}' 공연장을 찾지 못해 KSPO DOME 기준으로 안내해요. `,
    en: `Couldn't find a venue named '${shown}', so this is for KSPO DOME. `,
    ja: `'${shown}' という会場が見つからないため、KSPO DOME 基準でご案内します。 `,
    zh: `找不到名为 '${shown}' 的场馆，以下按 KSPO DOME 说明。 `,
  });
}

export interface ExitPrediction {
  venue: string;
  venueName: string;
  scale: Scale;
  dayType: DayKind;
  weather: Weather;
  weatherFrom: "forecast" | "input" | "default";
  key: string;
  curveFrom: string;
  n: number;
  minutes: number[];
  waitP50: number[];
  waitP90: number[];
  exitsP50: number[];
  /** minute = 공연장을 나서는 시각(종료 후 분), arrive = 차로 출구 대기열에 닿는 시각(minute + 걷기 10분 가정) — 대기는 arrive 기준 */
  at: { minute: number; arrive: number; p50: number; p90: number };
  later: { minute: number; arrive: number; p50: number; p90: number };
  basisNote: "exit-arrival";
  walkToCarMin: number;
  /** 공연 중(시작 +30분 ~ 종료)·오늘일 때만: 실시간 세 구역 재차로 보정한 종료 후 3시간 출차량(대기 곡선은 사전 모델 그대로) */
  nowcast?: import("@/lib/model/opsModels").Nowcast | null;
  best: { minute: number; p50: number };
  /** 대기 3분 이하로 나갈 수 있는 가장 이른 시점 */
  clearAt: number | null;
  basis: "real" | "synthetic";
  capacityPerMin: number;
}

/** 공연장 → 차까지 걷는 시간(가정). 출차 대기는 이 시간 뒤 출구 대기열에 닿는 시각 기준으로 계산한다 */
export const WALK_TO_CAR_MIN = 10;

export async function predictExit(args: {
  venue?: string;
  event_date?: string;
  minutes_after_end?: number;
  scale?: Scale;
  weather?: Weather;
}) {
  const model = await loadExitModel();
  if (!model)
    throw new Error("exit model not built (run scripts/build-exit-model.ts)");
  const v = resolveVenue(args.venue);
  const date = args.event_date ?? todayKST();
  const scale = args.scale ?? v.scale;
  let weather: Weather = "clear";
  let weatherFrom: ExitPrediction["weatherFrom"] = "default";
  if (args.weather) {
    weather = args.weather;
    weatherFrom = "input";
  } else {
    const w = await loadWeather();
    const d = w?.data.days.find((x) => x.date === date);
    if (d) {
      weather =
        d.sky === "rain" || d.sky === "snow" || (d.rainProb ?? 0) >= 60
          ? "rain"
          : "clear";
      weatherFrom = "forecast";
    }
  }
  const dt = dayType(date);
  const key = `${scale}|${dt}|${weather}`;
  const c = model.curves[key];
  const minutes = c.wait.p50.map((_, i) => i * 10);
  // 입력한 분을 그대로 쓴다(10분 칸 사이는 선형 보간). 예전엔 최소 10분으로 올리고 25분 뒤를 10분 칸으로 반올림해 '0분 vs 25분'이 '10분 vs 40분'으로 나왔다
  const at = (m: number) => {
    const x = Math.max(0, Math.min(minutes.at(-1)!, m)) / 10;
    const i = Math.min(minutes.length - 2, Math.floor(x));
    const f = x - i;
    const w = (a: number[]) => Math.round(a[i] + (a[i + 1] - a[i]) * f);
    return {
      minute: Math.round(x * 10),
      p50: w(c.wait.p50),
      p90: w(c.wait.p90),
    };
  };
  // 출구 도착 기준: 공연장을 m분에 나서면 차까지 걷기(10분 가정) 뒤 m+10분에 출구 대기열에 닿는다 — 대기는 그 시각 값
  const dep = (m: number) => {
    const a = at(m + WALK_TO_CAR_MIN);
    return { minute: Math.round(m), arrive: a.minute, p50: a.p50, p90: a.p90 };
  };
  const m0 = Math.max(0, args.minutes_after_end ?? 0); // 입력이 없으면 종료 직후 공연장을 나선다
  // 추천 출발: 입력 시각 이후 5분 간격 중 (종료 후 출발 분 + 대기)가 가장 작은 시각, 동률이면 빠른 쪽 — '지금 vs 25분 뒤' 비교와 같은 보간값을 쓴다
  const best = Array.from(
    {
      length:
        Math.floor(
          (minutes.at(-1)! -
            WALK_TO_CAR_MIN -
            Math.min(m0, minutes.at(-1)! - WALK_TO_CAR_MIN)) /
            5,
        ) + 1,
    },
    (_, k) => dep(m0 + k * 5),
  )
    .map((x) => ({ minute: x.minute, p50: x.p50, cost: x.minute + x.p50 }))
    .sort((a, b) => a.cost - b.cost || a.minute - b.minute)[0];
  const pred: ExitPrediction = {
    venue: v.id,
    venueName: v.nameKo,
    scale,
    dayType: dt,
    weather,
    weatherFrom,
    key,
    curveFrom: c.from,
    n: c.n,
    minutes,
    waitP50: c.wait.p50,
    waitP90: c.wait.p90,
    exitsP50: c.exits.p50,
    at: dep(m0),
    later: dep(m0 + 25),
    basisNote: "exit-arrival",
    walkToCarMin: WALK_TO_CAR_MIN,
    best: { minute: best.minute, p50: best.p50 },
    clearAt: minutes.find((m, i) => m >= 10 && c.wait.p50[i] <= 3) ?? null,
    basis: model.basis,
    capacityPerMin: model.capacityPerMin,
  };
  return { pred, sources: modelSources(model) };
}

export const predictExitWait = defineTool({
  name: "predict_exit_wait",
  title: "공연 후 출차 대기 예보",
  description:
    "공연장·공연일·종료 후 경과 분을 받아 주차장 출차 예상 대기시간(p50/p90)과 '지금 vs 25분 뒤' 비교, 추천 출발 시각을 반환합니다. 대기는 공연장을 나선 뒤 차까지 걸어(10분 가정) 출구에 닿는 시각 기준입니다. 오늘 공연 중(시작 +30분~종료)에는 실시간 주차 대수로 보정한 종료 후 3시간 출차량(80% 구간)도 줍니다. Predicts parking-exit wait after a show at Olympic Park (measured from arrival at the exit after an assumed 10-min walk to the car); during today's show it adds a live nowcast of post-show exits (promising in a pre-registered analysis, not confirmed).",
  input: z.object({
    venue: z
      .string()
      .default("kspodome")
      .describe(
        "kspodome | arena | olympichall | muselive | woori | lawn88 | waterstage (또는 공연장 이름)",
      ),
    event_date: DateArg.optional().describe("YYYY-MM-DD"),
    minutes_after_end: z
      .number()
      .min(0)
      .max(120)
      .optional()
      .describe("종료 후 공연장을 나서는 시각(분). 대기는 차까지 10분(가정) 걸은 뒤 출구 도착 시각 기준"),
    scale: z.enum(["small", "medium", "large"]).optional(),
    weather: z.enum(["clear", "rain"]).optional(),
    lang: LangSchema,
  }),
  async run({ lang, ...args }) {
    const { pred, sources } = await predictExit(args);
    // 모델 선택: 공연 시작 +30분 전 = 사전 모델만, 이후(종료 전까지) = 실시간 보정 나우캐스트를 함께(docs/nowcast-validation.md)
    if ((args.event_date ?? todayKST()) === todayKST()) {
      const { opsForecast } = await import("./ops");
      pred.nowcast = (await opsForecast(todayKST(), lang).catch(() => null))?.data.nowcast ?? null;
    }
    const vn = lang === "ko" ? pred.venueName : VENUE_MAP[pred.venue].nameEn;
    const syn = pred.basis === "synthetic";
    const summary = L(lang, {
      ko: `${vn} 공연이 끝나고 ${pred.at.minute}분 뒤에 공연장을 나서면, 차까지 걸어(약 ${pred.walkToCarMin}분, 가정) 종료 ${pred.at.arrive}분 뒤 출구에 닿고 그때 약 ${pred.at.p50}분 기다려요(혼잡하면 ${pred.at.p90}분). ${pred.later.minute}분 뒤에 나서면 약 ${pred.later.p50}분이에요. 끝나고 ${pred.best.minute}분 뒤에 나서는 걸 추천해요. (대기는 출구 도착 시각 기준)${syn ? " (시연용 데이터로 계산했어요)" : ""}`,
      en: `Leaving the venue ${pred.at.minute} min after the show at ${vn}: you reach the car-park exit at ~${pred.at.arrive} min (≈${pred.walkToCarMin}-min walk to the car, assumed) and wait ~${pred.at.p50} min (busy: ${pred.at.p90}); leaving at ${pred.later.minute} min: ~${pred.later.p50} min. Suggested: leave the venue ${pred.best.minute} min after the end. (Wait measured from arrival at the exit.)${syn ? " (synthetic demo data)" : ""}`,
      ja: `${vn} 終了${pred.at.minute}分後に会場を出ると、車まで徒歩約${pred.walkToCarMin}分(仮定)で終了${pred.at.arrive}分後に出口に着き、待ち約${pred.at.p50}分(混雑時${pred.at.p90}分)。${pred.later.minute}分後なら約${pred.later.p50}分。おすすめ: 終了${pred.best.minute}分後に会場を出る。(待ちは出口到着時点基準)${syn ? "(デモ用合成データ)" : ""}`,
      zh: `${vn} 演出结束${pred.at.minute}分钟后离开场馆，步行到车约${pred.walkToCarMin}分钟(假设)，结束${pred.at.arrive}分钟后到达出口，预计等待约${pred.at.p50}分钟(拥挤时${pred.at.p90}分钟)；${pred.later.minute}分钟后离开约${pred.later.p50}分钟。建议结束${pred.best.minute}分钟后离开场馆。(等待按到达出口时计算)${syn ? "(演示用合成数据)" : ""}`,
    });
    const nc = pred.nowcast;
    const ncTxt = nc
      ? L(lang, {
          ko: ` 실시간 보정(${nc.input.at} 세 구역 ${nc.input.parkingSum}대, 평소 ${nc.input.typical}대): 종료 후 3시간 출차 약 ${nc.total3h}대(80% 구간 ${nc.pi80[0]}~${nc.pi80[1]}, 모델 ${nc.basis.model}). 사전 등록 분석에서는 평균 곡선보다 오차가 작았지만 연속 공연 묶음 단위 재분석에서는 확정되지 않았어요.`,
          en: ` Live nowcast (${nc.input.at}: ${nc.input.parkingSum} cars in 3 zones vs usual ${nc.input.typical}): ~${nc.total3h} cars leave in the 3 h after the end (80% interval ${nc.pi80[0]}–${nc.pi80[1]}, model ${nc.basis.model}). Lower error than the average curve in a pre-registered analysis, not confirmed by a conservative re-analysis by consecutive-show runs.`,
          ja: ` 実時間補正: 終了後3時間の出庫 約${nc.total3h}台(80%区間 ${nc.pi80[0]}~${nc.pi80[1]})。事前登録分析では平均曲線より誤差が小さいが、連続公演単位の再分析では未確定。`,
          zh: ` 实时修正: 结束后3小时驶出约${nc.total3h}辆(80%区间 ${nc.pi80[0]}~${nc.pi80[1]})。预先登记分析中误差低于平均曲线，但按连续演出分组的再分析未能确认。`,
        })
      : "";
    const evidence = L(lang, {
      ko: ` 근거: 비슷한 행사 ${pred.n}건(${pred.curveFrom}) 곡선.`,
      en: ` Evidence: curve from ${pred.n} similar events (${pred.curveFrom}).`,
      ja: ` 根拠: 類似公演${pred.n}件(${pred.curveFrom})。`,
      zh: ` 依据: ${pred.n}场类似演出(${pred.curveFrom})。`,
    });
    return { data: pred, sources, summary: venueFallbackNote(args.venue, lang) + summary + evidence + ncTxt, card: "exit" };
  },
});

export interface TripPlan {
  venue: string;
  car: {
    leaveAt: number;
    waitP50: number;
    waitP90: number;
    totalToExit: number;
  };
  subway: {
    station: string;
    stationEn: string;
    lines: string;
    walkMin: number;
    /** 걷기 시간 출처: TMAP 보행자 경로(저장본) 또는 가정값 */
    walkSource: "tmap" | "assumed";
    /** ♿ 엘리베이터·리프트에서 계단 없이 걷는 시간(TMAP) */
    stepFreeMin?: number;
    stationDelay: number;
    headwayWait: number;
    total: number;
    realtime?: { line: string; msg: string }[];
    /** 그 요일·공연 끝나는 시각 열차 혼잡도(SK 지오비전 퍼즐 통계, 저장본에 있을 때만) */
    congestion?: { line: string; pct: number }[];
    /** 공원 둘레의 다른 역(걷는 시간 순) — 몽촌토성역(8호선)·한성백제역(9호선) 등. 저장본에 있는 역만(F-14) */
    otherStations?: { station: string; stationEn: string; lines: string; walkMin: number; distanceM: number; stepFreeMin?: number }[];
  };
  recommend: "car" | "subway";
}

/** 지하철 실시간 도착(9단계에서 등록) */
let subwayProvider:
  | ((station: string) => Promise<{ line: string; msg: string }[] | null>)
  | null = null;
export function registerSubwayProvider(p: typeof subwayProvider) {
  subwayProvider = p;
}

export const planTripHome = defineTool({
  name: "plan_trip_home",
  title: "귀가 플랜 비교",
  description:
    "공연 후 귀가 방법을 비교합니다: 차(주차장 출차 대기) vs 지하철(가까운 역 도보 + 역 혼잡 + 배차). 역에서 공연장까지 걷는 시간(TMAP)과 ♿ 엘리베이터·휠체어 리프트에서 계단 없이 가는 길(휠체어·유모차·교통약자)도 함께 줍니다. Compares driving out (exit wait) vs taking the subway after a show, and gives the walk from the nearest subway station to the venue, including a step-free (wheelchair-accessible) route from the station elevator or lift.",
  input: z.object({
    venue: z.string().default("kspodome"),
    mode: z
      .enum(["car", "subway"])
      .default("car")
      .describe("사용자가 고려 중인 수단"),
    event_date: DateArg.optional(),
    lang: LangSchema,
  }),
  async run({ venue, event_date, lang }) {
    const { pred, sources } = await predictExit({
      venue,
      event_date,
      minutes_after_end: 0, // 종료 직후 공연장을 나선다(대기는 차까지 10분 걸은 뒤 출구 도착 기준)
    });
    // 걷기: TMAP 보행자 경로 저장본(가장 빠른 역)이 있으면 그것, 없으면 가정값
    const allRoutes = venueAccess(pred.venue)?.routes ?? [];
    const access = allRoutes[0];
    const otherStations = allRoutes.slice(1).map((r) => ({ station: `${r.station}역`, stationEn: `${STATION_EN[r.station] ?? r.station} Stn`, lines: r.lines, walkMin: r.timeMin, distanceM: r.distanceM, stepFreeMin: r.stepFree?.timeMin }));
    const st = access
      ? {
          station: `${access.station}역`,
          stationEn: `${STATION_EN[access.station] ?? access.station} Stn`,
          lines: access.lines,
          walkMin: access.timeMin,
        }
      : (STATION_WALK[pred.venue] ?? STATION_WALK.kspodome);
    const date = event_date ?? todayKST();
    const congestion = access
      ? stationCongestion(access.station, date, 22)
      : [];
    await import("@/lib/data/seoul"); // 지하철 실시간 공급자 등록
    const realtime = subwayProvider
      ? ((await subwayProvider(st.station).catch(() => null)) ?? undefined)
      : undefined;
    const subwayTotal = st.walkMin + STATION_DELAY[pred.scale] + HEADWAY_WAIT;
    const carTotal = WALK_TO_CAR_MIN + pred.at.p50; // 차량까지 이동 10분(가정) + 출구 도착 기준 출차 대기
    const plan: TripPlan = {
      venue: pred.venue,
      car: {
        leaveAt: 10,
        waitP50: pred.at.p50,
        waitP90: pred.at.p90,
        totalToExit: carTotal,
      },
      subway: {
        ...st,
        walkSource: access ? "tmap" : "assumed",
        stepFreeMin: access?.stepFree?.timeMin,
        stationDelay: STATION_DELAY[pred.scale],
        headwayWait: HEADWAY_WAIT,
        total: subwayTotal,
        realtime,
        congestion: congestion.length ? congestion : undefined,
        otherStations: otherStations.length ? otherStations : undefined,
      },
      recommend: subwayTotal < carTotal ? "subway" : "car",
    };
    // 역 이름은 답 언어 표기로(F-11): 저장본에 있는 역은 4개 언어 표, 가정값(저장본 없음)은 한국어·영어 이름
    const stn = (l: Lang) => (access ? stationNameFull(access.station, l) : l === "ko" ? st.station : st.stationEn);
    const others = allRoutes.slice(1);
    const otherTxt = others.length
      ? L(lang, {
          ko: ` 다른 역까지 걷기: ${others.map((r) => `${stationNameFull(r.station, "ko")}(${r.lines}호선) ${r.timeMin}분`).join(", ")}.`,
          en: ` Walk to other stations: ${others.map((r) => `${stationNameFull(r.station, "en")} (Line ${r.lines}) ${r.timeMin} min`).join(", ")}.`,
          ja: ` ほかの駅まで徒歩: ${others.map((r) => `${stationNameFull(r.station, "ja")}(${r.lines}号線) ${r.timeMin}分`).join("、")}。`,
          zh: ` 步行到其他车站: ${others.map((r) => `${stationNameFull(r.station, "zh")}(${r.lines}号线) ${r.timeMin}分钟`).join("、")}。`,
        })
      : "";
    const summary = L(lang, {
      ko: `차로 가면 주차장을 빠져나가기까지 약 ${carTotal}분 걸려요(대기 ${pred.at.p50}분, 혼잡하면 ${pred.at.p90}분). 지하철은 ${stn(lang)}(${st.lines}호선)까지 걷기 ${st.walkMin}분, 역 혼잡 ${STATION_DELAY[pred.scale]}분, 배차 ${HEADWAY_WAIT}분으로 약 ${subwayTotal}분이에요. ${plan.recommend === "subway" ? "지하철" : "차"}이 더 빨라요.`,
      en: `Car: ~${carTotal} min until you exit the lot (wait ${pred.at.p50}, busy ${pred.at.p90}). Subway: ${stn(lang)} (Line ${st.lines}) walk ${st.walkMin} + station crowd ${STATION_DELAY[pred.scale]} + headway ${HEADWAY_WAIT} ≈ ${subwayTotal} min. Recommended: ${plan.recommend}.`,
      ja: `車: 駐車場を出るまで約${carTotal}分(待ち${pred.at.p50}分)。地下鉄: ${stn(lang)}(${st.lines}号線) 徒歩${st.walkMin}分+駅混雑${STATION_DELAY[pred.scale]}分+待ち${HEADWAY_WAIT}分 ≈ ${subwayTotal}分。おすすめ: ${plan.recommend === "subway" ? "地下鉄" : "車"}。`,
      zh: `开车: 驶出停车场约${carTotal}分钟(等待${pred.at.p50}分钟)。地铁: ${stn(lang)}(${st.lines}号线) 步行${st.walkMin}分+车站拥挤${STATION_DELAY[pred.scale]}分+候车${HEADWAY_WAIT}分 ≈ ${subwayTotal}分钟。推荐: ${plan.recommend === "subway" ? "地铁" : "开车"}。`,
    });
    // ♿ 계단 없는 길(엘리베이터·리프트에서 TMAP '계단 제외' 경로) — 저장본에 있을 때만
    const sf = access?.stepFree;
    const stepTxt = sf
      ? L(lang, {
          ko: ` 계단 없이 가려면 ${stn("ko")} ${sf.via === "lift" ? "휠체어 리프트" : "엘리베이터"}에서 공연장까지 걸어서 약 ${sf.timeMin}분(${sf.distanceM}m)이에요.`,
          en: ` Step-free: from the ${sf.via === "lift" ? "wheelchair lift" : "elevator"} at ${stn("en")} it is about ${sf.timeMin} min (${sf.distanceM} m) on foot to the venue.`,
          ja: ` 段差なしなら${stn("ja")}の${sf.via === "lift" ? "車いすリフト" : "エレベーター"}から会場まで徒歩約${sf.timeMin}分(${sf.distanceM}m)。`,
          zh: ` 无台阶路线: 从${stn("zh")}的${sf.via === "lift" ? "轮椅升降机" : "电梯"}步行到场馆约${sf.timeMin}分钟(${sf.distanceM}米)。`,
        })
      : "";
    return {
      data: { plan, prediction: pred },
      sources,
      summary: venueFallbackNote(venue, lang) + summary + stepTxt + otherTxt,
      card: "trip",
    };
  },
});
