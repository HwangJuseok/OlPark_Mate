/**
 * 운영 모델(앱 적용) — 만차 확률(data/processed/full-model.json, docs/ops-validation.md)과
 * 실시간 보정 나우캐스트(data/processed/nowcast-model.json + nowcast-interval.json, docs/nowcast-validation.md).
 *  - 언제 무엇을 쓰나: 공연 시작 +30분 전에는 사전 모델(출차 곡선·만차 확률), 시작 +30분 ~ 종료 사이에는
 *    실시간 세 구역 재차로 종료 후 3시간 총 출차량을 나우캐스트(M2)한다.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { isHoliday, dayType } from "@/lib/time";
import { startTimesOn } from "@/lib/model/kopisSchedule";

/** KOPIS 공연장 좌석 수(data/processed/kopis-history-2025.json halls) */
export const VENUE_SEATS: Record<string, number> = {
  kspodome: 15000,
  arena: 5003,
  olympichall: 2452,
  muselive: 237,
  woori: 1184,
  lawn88: 10000,
  waterstage: 1000,
};

const read = async <T>(f: string): Promise<T | null> =>
  readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "data/processed", f), "utf8")
    .then((t) => JSON.parse(t) as T)
    .catch(() => null);

type FullModel = {
  chosen: string;
  threshold: number;
  capacity: number;
  features: string[];
  mu: number[];
  sd: number[];
  beta: number[] | null;
  holdout: { brier: number; auc: number };
  holdoutBase: { brier: number; auc: number };
  test?: { diff: number; lo: number; hi: number; p: number; pHolm: number };
  calibration: { bin: string; n: number; meanP: number | null; observed: number | null }[];
  nTrain: number;
  base: { rEv: number; rNe: number };
};
type NowcastModel = { chosen: string; params: { b: number[] }; typical: { byDow: number[][] } };
type NowcastInterval = { residualQuantiles: { q05: number; q10: number; q90: number; q95: number }; holdoutCoverage: { pi80: number; pi90: number; n: number }; cvEvents: number };

export interface DayShow {
  title: string;
  venue?: string;
  starts: string[];
  runtimeMin?: number;
}
const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const clock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.round(m) % 60).padStart(2, "0")}`;

export function showsOn(date: string, events: { title: string; venue?: string; schedule?: string; runtimeMin?: number }[]): DayShow[] {
  return events.map((e) => ({ title: e.title, venue: e.venue, starts: e.schedule ? startTimesOn(e.schedule, date) : [], runtimeMin: e.runtimeMin }));
}

/** 같은 날 서로 다른 공연장의 시작 시각이 ±60분 이내로 겹치는 공연들 */
export function overlapping(shows: DayShow[]) {
  const timed = shows.filter((s) => s.venue && s.starts.length);
  const hit = new Set<number>();
  timed.forEach((a, i) =>
    timed.forEach((b, j) => {
      if (i < j && a.venue !== b.venue && a.starts.some((ta) => b.starts.some((tb) => Math.abs(toMin(ta) - toMin(tb)) <= 60))) {
        hit.add(i);
        hit.add(j);
      }
    }),
  );
  return [...hit].sort().map((i) => timed[i]);
}

export interface FullProb {
  /** 고점유일(공원 전체 재차가 하루 중 한 번이라도 threshold 대 이상) — '만차'라고 불렀지만 주차장이 꽉 찬다는 뜻이 아니다 */
  threshold: number;
  /** 학습 기간 같은 유형(공연 있는 날/없는 날) 고점유일 비율 — 모델이 이것을 이기지 못해 화면에는 이것을 먼저 보인다 */
  baseRate: number;
  probability: number;
  calibration: { bin: string; n: number; observed: number | null };
  inputs: Record<string, number>;
  basis: { model: string; trainDays: number; holdoutBrier: number; baseBrier: number; holdoutAuc: number; significant: boolean; doc: string };
}
/** 만차(그날 최대 재차 ≥ 용량×69%) 확률 — 그날 아침에 알 수 있는 입력만 쓴다 */
export async function fullProbability(date: string, shows: DayShow[], rain: boolean): Promise<FullProb | null> {
  const M = await read<FullModel>("full-model.json");
  if (!M?.beta) return null;
  const big = shows.filter((s) => s.venue && (VENUE_SEATS[s.venue] ?? 0) >= 2000);
  const venues = [...new Set(shows.map((s) => s.venue).filter(Boolean) as string[])];
  const bigVenues = [...new Set(big.map((s) => s.venue!))];
  const concurrent = overlapping(big).length >= 2;
  const firstStart = big.flatMap((s) => s.starts).sort()[0];
  const x = [bigVenues.length, venues.reduce((a, v) => a + (VENUE_SEATS[v] ?? 0), 0) / 1000, concurrent ? 1 : 0, dayType(date) === "weekend" || isHoliday(date) ? 1 : 0, firstStart ? toMin(firstStart) / 60 : 0, rain ? 1 : 0];
  const z = [1, ...x.map((v, j) => (v - M.mu[j]) / M.sd[j])];
  const p = 1 / (1 + Math.exp(-z.reduce((s, v, j) => s + v * M.beta![j], 0)));
  const cal = M.calibration.find((c) => {
    const [lo, hi] = c.bin.split("–").map(Number);
    return p >= lo && (hi >= 1 ? p <= 1 : p < hi);
  }) ?? M.calibration.at(-1)!;
  return {
    threshold: Math.round(M.capacity * M.threshold),
    baseRate: Math.round((bigVenues.length ? M.base.rEv : M.base.rNe) * 100) / 100,
    probability: Math.round(p * 100) / 100,
    calibration: { bin: cal.bin, n: cal.n, observed: cal.observed },
    inputs: Object.fromEntries(M.features.map((f, j) => [f, Math.round(x[j] * 100) / 100])),
    basis: { model: M.chosen, trainDays: M.nTrain, holdoutBrier: M.holdout.brier, baseBrier: M.holdoutBase.brier, holdoutAuc: M.holdout.auc, significant: (M.test?.pHolm ?? 1) < 0.05, doc: "docs/ops-validation.md" },
  };
}

export interface Nowcast {
  total3h: number;
  pi80: [number, number];
  pi90: [number, number];
  input: { parkingSum: number; typical: number; X: number; seats: number; at: string };
  window: string;
  basis: { model: string; cvEvents: number; holdoutCoverage80: number; holdoutCoverage90: number; doc: string };
}
/**
 * 실시간 보정 나우캐스트 — 시작 +30분 ~ 종료 사이에만 낸다(그 밖에는 null → 사전 모델).
 * seats: 겹치는 공연(±60분) 좌석 합(세 구역 합계로는 공연을 나눌 수 없어 합산 — 2026-11-29 규칙과 같다).
 */
export async function nowcast(args: { date: string; start: string; runtimeMin: number; seats: number; parkingSum: number | null; nowMin: number }): Promise<Nowcast | null> {
  const st = toMin(args.start);
  const end = st + args.runtimeMin;
  if (args.parkingSum == null || args.nowMin < st + 30 || args.nowMin >= end) return null;
  const [M, I] = await Promise.all([read<NowcastModel>("nowcast-model.json"), read<NowcastInterval>("nowcast-interval.json")]);
  if (!M || !I) return null;
  const dow = new Date(`${args.date}T00:00:00Z`).getUTCDay();
  const bin = Math.min(143, Math.floor(args.nowMin / 10));
  const typical = M.typical.byDow[dow][bin];
  const X = args.parkingSum - typical;
  const b = M.params.b;
  const weekend = dayType(args.date) === "weekend" ? 1 : 0;
  const T = Math.max(0, b[0] + b[1] * X + (b[2] * args.seats) / 1000 + b[3] * weekend);
  const q = I.residualQuantiles;
  const r = (v: number) => Math.max(0, Math.round(v));
  return {
    total3h: Math.round(T),
    pi80: [r(T + q.q10), r(T + q.q90)],
    pi90: [r(T + q.q05), r(T + q.q95)],
    input: { parkingSum: Math.round(args.parkingSum), typical, X: Math.round(X), seats: args.seats, at: clock(args.nowMin) },
    window: `${clock(end)}~${clock(end + 180)}`,
    basis: { model: M.chosen, cvEvents: I.cvEvents, holdoutCoverage80: I.holdoutCoverage.pi80, holdoutCoverage90: I.holdoutCoverage.pi90, doc: "docs/nowcast-validation.md" },
  };
}
