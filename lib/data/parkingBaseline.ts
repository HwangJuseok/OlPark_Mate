import { readFileSync } from "node:fs";
import path from "node:path";
import type { CongestionLevel } from "./types";
import { dayType } from "../time";

/**
 * 시간대별 주차 기준선(F-07, D-082) — data/processed/parking-hour-baseline.json(scripts/build-parking-baseline.ts 가
 * 2025 입출차 집계본에서 만든 값)을 읽어 "지금 대수가 평소 이 시간보다 많은가 / 공연일 하루 최대의 몇 %인가"를 판단한다.
 * 혼잡도 기록(주차장 혼잡도 정보)이 없는 시간대에도, 실시간 값을 못 받을 때도 판단을 내리기 위한 것이다.
 */
export interface HourBaseline {
  hour: number;
  n: number;
  p25: number;
  median: number;
  p75: number;
  p90: number;
}
export interface ParkingBaseline {
  days: { complete: number; weekday: number; weekend: number; excluded: number };
  hours: Record<"weekday" | "weekend", HourBaseline[]>;
  eventDayPeak: { days: number; median: number; p90: number; max: number };
  /** 실시간 집계의 심야 바닥값(2026-11-30 01시대 실측). 입출차 기록 기준 재차와 집계 기준이 달라, 평소 분포가 이 값에 못 미치는 시간대는 비교하지 않는다 */
  liveNightFloor?: { date: string; window: string; n: number; min: number; median: number; max: number };
}

let cached: ParkingBaseline | null | undefined;
export function parkingBaseline(): ParkingBaseline | null {
  if (cached !== undefined) return cached;
  try {
    cached = JSON.parse(readFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), "data/processed/parking-hour-baseline.json"), "utf8")) as ParkingBaseline;
  } catch {
    cached = null;
  }
  return cached;
}

export type VsUsual = "lower" | "similar" | "higher" | "muchHigher";

/** 주차 혼잡 판단 — get_parking_status 응답의 judgement 필드 */
export interface ParkingJudgement {
  /**
   * 종합 등급. 실시간 대수가 있으면 그 점유율로, 없으면 이 시간대 평소(중앙값) 점유율로 매긴다.
   * null = 판단 보류(held): 실시간 대수를 2025 기록과 견줄 수 없는 시간대(comparable=false)에는 혼잡·만차 단계를 내지 않는다(D-084)
   */
  level: CongestionLevel | null;
  /** 판단 보류 — basis 가 live 이고 comparable 이 false 일 때 true. 대수(occupancyPct 의 분자)는 그대로 준다 */
  held: boolean;
  /** 등급을 무엇으로 매겼나: live = 지금 실시간 대수 / usual = 2025 같은 요일 유형·시간대 중앙값(실시간 값을 못 받았을 때) */
  basis: "live" | "usual";
  /** 등급에 쓴 점유율(%) = 대수 ÷ 세 구역 추정 수용량 */
  occupancyPct: number;
  capacityEst: number;
  thresholds: { busyPct: number; fullPct: number };
  /** 평소 이 시간(같은 요일 유형)과 견준 결과. 25% 미만 lower · 25~75% similar · 75~90% higher · 90% 초과 muchHigher. 실시간 값이 없거나 견줄 수 없는 시간대(comparable=false)면 null */
  vsUsual: VsUsual | null;
  /**
   * 실시간 값을 2025 입출차 기록의 평소 분포와 견줄 수 있는 시간대인가.
   * 실시간 집계는 심야에도 약 1,090대(liveFloor)에서 거의 내려가지 않는데, 입출차 기록으로 센 심야 재차는 200대 안팎이다(집계 기준이 다름 —
   * 제공 기관 설명(공공데이터포털 15168686): "장기 주차인경우에는 종료일이 표기가 되어 있지 않아 실제 주차대수정보가 정확하지 않을수 있습니다").
   * 그래서 평소 상위 10% 값이 이 바닥값에 못 미치는 시간대(평일 21 ~ 8시, 주말·공휴일 22 ~ 9시)는 "평소보다 많다/적다"·공연일 최대 대비 비율·혼잡 단계를 내지 않는다
   */
  comparable: boolean;
  /** 실시간 집계의 심야 바닥값(실측 근거) */
  liveFloor?: { median: number; date: string; window: string };
  /** 2025 같은 요일 유형·시간대 세 구역 재차 분포(대) */
  usual: { dayType: "weekday" | "weekend"; hour: number; median: number; p90: number; p25: number; p75: number; days: number };
  /** 2025 공연 있는 날의 하루 최대 재차(대): 중앙값·최대, 날 수 */
  eventDayPeak: { median: number; max: number; days: number };
  /** 지금 대수가 공연일 하루 최대(중앙값)의 몇 %인가. 실시간 값이 없으면 평소 중앙값 기준. 견줄 수 없는 시간대의 실시간 값이면 null */
  pctOfEventDayPeak: number | null;
  /**
   * 보정 대수(D-085) = max(0, 실시간 대수 − 장기 주차 추정분). 견줄 수 있는 시간대의 실시간 값에만 있다 —
   * 이때 level·occupancyPct·vsUsual·pctOfEventDayPeak 는 모두 이 값으로 매긴다. 원시 대수는 응답의 liveTotal 에 그대로 있다
   */
  correctedTotal?: number;
  /** 장기 주차 추정분(대) — 2026-11-30 심야 실측 바닥값 중앙값 − 그날 요일 유형·시간대의 2025 재차 중앙값(liveLongTermEst) */
  longTermEst?: number;
  /** 원시 대수(빼기 전) 기준 점유율(%) */
  rawOccupancyPct?: number;
}

/**
 * 실시간 대수를 2025 입출차 기록의 평소 분포와 견줄 수 있는 시간대인가 — 평소 상위 10% 값이 실시간 집계의 심야 바닥값 이상인 시간대.
 * 바닥값이나 그 시간대 기준선이 없으면 견줄 수 있다고 본다(예전과 같음).
 */
export function liveComparable(dt: "weekday" | "weekend", hour: number, base: ParkingBaseline | null = parkingBaseline()): boolean {
  const u = base?.hours[dt]?.[hour];
  const floor = base?.liveNightFloor;
  return !floor || !u || u.p90 >= floor.median;
}

/**
 * 장기 주차 추정분(D-085) = 실시간 심야 바닥값(liveNightFloor) 중앙값 − 바닥값을 잰 날의 요일 유형·시간대 2025 재차 중앙값.
 * 제공 기관 설명(장기 주차는 종료일이 표기되지 않아 실제 주차 대수가 정확하지 않을 수 있음)에 따라, 실시간 집계에 늘 얹혀 있는 몫을
 * 2026-11-30 심야 실측으로 추정한 값이다(약 868대 = 1,090 − 222). 파일 값에서 계산하고 숫자를 따로 적어 두지 않는다. 값이 없으면 null(보정 안 함)
 */
export function liveLongTermEst(base: ParkingBaseline | null = parkingBaseline()): number | null {
  const f = base?.liveNightFloor;
  const hour = Number(f?.window.slice(0, 2));
  const u = f && Number.isInteger(hour) ? base!.hours[dayType(f.date)]?.[hour] : undefined;
  return f && u ? Math.max(0, f.median - u.median) : null;
}

export interface LiveLevel {
  occupancyPct: number;
  level: CongestionLevel | null;
  /** 보정했을 때만: 보정 대수·장기 주차 추정분·원시 기준 점유율(D-085) */
  correctedTotal?: number;
  longTermEst?: number;
  rawOccupancyPct?: number;
}

/**
 * 실시간 대수 → 점유율·혼잡 단계. 홈 주차 카드·챗봇·MCP(get_parking_status) 가 모두 이 함수로 단계를 받는다
 * (lib/data/adapters/parkingLive.ts 의 withOccupancy, 아래 judgeParking). 견줄 수 없는 시간대면 단계 없음(null = 판단 보류, D-084).
 * longTermEst 를 주면(실시간 값) 견줄 수 있는 시간대에는 보정 대수 max(0, total − longTermEst)로 점유율·단계를 매긴다(D-085).
 * 견줄 수 없는 시간대는 D-084 와 똑같다(원시 대수의 점유율, 단계 없음)
 */
export function liveLevel(
  total: number,
  cal: { capacityEst: number; thresholds: { busyPct: number; fullPct: number } },
  comparable: boolean,
  longTermEst: number | null = null,
): LiveLevel {
  const pct = (n: number) => Math.round((n / cal.capacityEst) * 100);
  const rawOccupancyPct = pct(total);
  if (!comparable) return { occupancyPct: rawOccupancyPct, level: null };
  const correctedTotal = longTermEst === null ? total : Math.max(0, total - longTermEst);
  const occupancyPct = pct(correctedTotal);
  const level: CongestionLevel = occupancyPct >= cal.thresholds.fullPct ? "full" : occupancyPct >= cal.thresholds.busyPct ? "busy" : "smooth";
  return longTermEst === null ? { occupancyPct, level } : { occupancyPct, level, correctedTotal, longTermEst, rawOccupancyPct };
}

export function judgeParking(
  liveTotal: number | null,
  dt: "weekday" | "weekend",
  hour: number,
  cal: { capacityEst: number; thresholds: { busyPct: number; fullPct: number } } | null,
  base: ParkingBaseline | null = parkingBaseline(),
): ParkingJudgement | null {
  const u = base?.hours[dt]?.[hour];
  if (!base || !u || !cal) return null;
  const ref = liveTotal ?? u.median;
  const floor = base.liveNightFloor;
  // 평소 상위 10% 값이 실시간 집계의 심야 바닥값에 못 미치는 시간대는 두 값의 집계 기준이 달라 견주지 않는다
  const comparable = liveComparable(dt, hour, base);
  // 실시간 대수는 견줄 수 없는 시간대면 단계를 내지 않는다(판단 보류). 실시간 값이 없을 때의 평소 중앙값 판단은 예전과 같다
  // 실시간 값이면 장기 주차 추정분을 빼고(D-085) 매긴다. 평소 중앙값(입출차 기록)은 빼지 않는다
  const lv = liveLevel(ref, cal, liveTotal === null || comparable, liveTotal === null ? null : liveLongTermEst(base));
  const { occupancyPct, level } = lv;
  const cmp = lv.correctedTotal ?? ref;
  const held = liveTotal !== null && !comparable;
  const vsUsual: VsUsual | null = liveTotal === null || !comparable ? null : cmp < u.p25 ? "lower" : cmp <= u.p75 ? "similar" : cmp <= u.p90 ? "higher" : "muchHigher";
  return {
    level,
    held,
    basis: liveTotal === null ? "usual" : "live",
    occupancyPct,
    capacityEst: cal.capacityEst,
    thresholds: { busyPct: cal.thresholds.busyPct, fullPct: cal.thresholds.fullPct },
    vsUsual,
    comparable,
    liveFloor: floor ? { median: floor.median, date: floor.date, window: floor.window } : undefined,
    usual: { dayType: dt, hour, median: u.median, p90: u.p90, p25: u.p25, p75: u.p75, days: u.n },
    eventDayPeak: { median: base.eventDayPeak.median, max: base.eventDayPeak.max, days: base.eventDayPeak.days },
    pctOfEventDayPeak: liveTotal !== null && !comparable ? null : Math.round((cmp / base.eventDayPeak.median) * 100),
    ...(lv.correctedTotal !== undefined ? { correctedTotal: lv.correctedTotal, longTermEst: lv.longTermEst, rawOccupancyPct: lv.rawOccupancyPct } : {}),
  };
}
