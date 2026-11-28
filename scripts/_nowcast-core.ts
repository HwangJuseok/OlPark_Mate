/**
 * 나우캐스트·운영 지표 분석 공용 — scripts/validate-nowcast.ts(해시 고정이라 수정하지 않음)와 같은 정의를 옮긴 것.
 * 기본 설정에서 validate-nowcast 의 홀드아웃 수치가 그대로 나오는지 scripts/robustness.ts 가 확인한다.
 */
import { readFileSync } from "node:fs";
import { performsOn, startTimesOn } from "../lib/model/kopisSchedule";
import { buildOcc3 } from "./_occ3";

export const SEED = 20261129;
export const B = 4000;
export const K = 12;
export const LEAD = 10;
export const H3 = 18;
export const TRAIN_END = "2025-09-12";

export type S = { date: string; title: string; scale: string; dayType: string; weather: string; endBin: number; seats?: number; set: string };
export type R = S & { X: number; Xpos: number; T: number; drop: number[]; clear90: number; month: string; dow: number; peak: number; conc: number };

export const pct = (a: number[], p: number) => {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y);
  const i = (s.length - 1) * p;
  return s[Math.floor(i)] + (s[Math.ceil(i)] - s[Math.floor(i)]) * (i - Math.floor(i));
};
export const med = (a: number[]) => pct(a, 0.5);
export const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
export const dowOf = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
export const r1 = (x: number) => Math.round(x * 10) / 10;
export const r3 = (x: number) => Math.round(x * 1000) / 1000;
export const argmax = (a: number[]) => a.reduce((bi, x, i) => (x > a[bi] ? i : bi), 0);
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** d[i] = 기준 오차 − 채택 오차(양수면 채택이 나음) */
export function boot(d: number[], seed = SEED) {
  const r = rng(seed);
  const ms: number[] = [];
  for (let it = 0; it < B; it++) {
    let s = 0;
    for (let j = 0; j < d.length; j++) s += d[Math.floor(r() * d.length)];
    ms.push(s / d.length);
  }
  const le = ms.filter((x) => x <= 0).length / B;
  const ge = ms.filter((x) => x >= 0).length / B;
  return { diff: mean(d), lo: pct(ms, 0.025), hi: pct(ms, 0.975), p: Math.min(1, 2 * Math.min(le, ge)) };
}
export function holm(ps: number[]) {
  const order = ps.map((p, i) => [p, i] as const).sort((a, b) => a[0] - b[0]);
  const adj = new Array(ps.length).fill(0);
  let run = 0;
  order.forEach(([p, i], r) => {
    run = Math.max(run, Math.min(1, (ps.length - r) * p));
    adj[i] = run;
  });
  return adj;
}
/** 선형계 풀이(가우스 소거) */
export function solve(A: number[][], y: number[]) {
  const p = y.length;
  const M = A.map((row, i) => [...row, y[i]]);
  for (let c = 0; c < p; c++) {
    let piv = c;
    for (let r = c + 1; r < p; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < p; r++) {
      if (r === c || !M[c][c]) continue;
      const f = M[r][c] / M[c][c];
      for (let j = c; j <= p; j++) M[r][j] -= f * M[c][j];
    }
  }
  return M.map((row, i) => (row[i] ? row[p] / row[i] : 0));
}
export function ols(X: number[][], y: number[]) {
  const p = X[0].length;
  const A = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => X.reduce((s, r) => s + r[i] * r[j], 0)));
  return solve(A, Array.from({ length: p }, (_, i) => X.reduce((s, r, n) => s + r[i] * y[n], 0)));
}

const TRIES = (k: string) => {
  const [a, b, c] = k.split("|");
  return [k, `${a}|*|${c}`, `${a}|${b}|*`, `${a}|*|*`, "*|*|*"];
};
export const inGroup = (s: R, t: string) => {
  const [a, b, c] = t.split("|");
  return (a === "*" || s.scale === a) && (b === "*" || s.dayType === b) && (c === "*" || s.weather === c);
};
export function groupOf(pool: R[], key: string) {
  for (const t of TRIES(key)) {
    const g = pool.filter((s) => inGroup(s, t));
    if (g.length >= 3) return { t, g };
  }
  return { t: "*|*|*", g: pool };
}

/** KOPIS 2025: 그날 대형 공연장(좌석 2,000 이상) 공연 정보 */
type Show = { hallId: string; hall: string; seats: number; from: string; to: string; schedule?: string };
type ShowR = Show & { runtimeMin?: number; title?: string };
const kop = JSON.parse(readFileSync("data/processed/kopis-history-2025.json", "utf8")) as { shows: ShowR[] };
/** KOPIS 예정 종료(그날 좌석이 가장 많은 대형 공연장의 마지막 회차 시작 + 러닝타임) → 10분 칸. 정보가 없으면 null */
export function scheduledEndBin(d: string): number | null {
  const on = kop.shows.filter((x) => x.seats >= 2000 && x.from <= d && d <= x.to && performsOn(x.schedule, d) && x.runtimeMin && startTimesOn(x.schedule, d).length);
  if (!on.length) return null;
  const top = on.sort((a, b) => b.seats - a.seats)[0];
  const st = startTimesOn(top.schedule, d).at(-1)!;
  return Math.round((toMin(st) + top.runtimeMin!) / 10);
}
const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export function dayShows(d: string) {
  const on = kop.shows.filter((x) => x.from <= d && d <= x.to && performsOn(x.schedule, d));
  const halls = new Map<string, { seats: number; starts: string[] }>();
  for (const x of on) {
    const h = halls.get(x.hallId) ?? { seats: x.seats, starts: [] };
    h.starts.push(...startTimesOn(x.schedule, d));
    halls.set(x.hallId, h);
  }
  const big = [...halls.entries()].filter(([, h]) => h.seats >= 2000);
  let concurrent = false;
  for (const [a, ha] of big)
    for (const [b, hb] of big)
      if (a < b) for (const ta of ha.starts) for (const tb of hb.starts) if (Math.abs(toMin(ta) - toMin(tb)) <= 60) concurrent = true;
  const starts = big.flatMap(([, h]) => h.starts).sort();
  return {
    nBig: big.length,
    seatsSum: [...halls.values()].reduce((a, h) => a + h.seats, 0),
    concurrent,
    firstStartHour: starts.length ? toMin(starts[0]) / 60 : 0,
  };
}
/** validate-nowcast 의 동시 공연 판정(대형 = 지정 5개 공연장) — 같은 정의를 그대로 둔다 */
const BIG5 = new Set(["FC001247-01", "FC001247-02", "FC001247-03", "FC001247-07", "FC001247-08"]);
export function concurrent5(d: string) {
  const on = kop.shows.filter((x) => BIG5.has(x.hallId) && x.from <= d && d <= x.to && performsOn(x.schedule, d));
  for (const a of on)
    for (const b of on)
      if (a.hallId < b.hallId)
        for (const ta of startTimesOn(a.schedule, d)) for (const tb of startTimesOn(b.schedule, d)) if (Math.abs(toMin(ta) - toMin(tb)) <= 60) return true;
  return false;
}

export type TypicalMode = "train" | "prev4w" | "prev8w";
let occCache: Awaited<ReturnType<typeof buildOcc3>> | null = null;
/** opts.endOverride: 날짜 → 종료 칸(예: KOPIS 예정 종료), 없으면 표본 endBin(출차 급증 판정). opts.shift: 종료 칸에 더할 칸 수. opts.lead: 입력 시점(종료 몇 칸 전) */
export async function buildRows(mode: TypicalMode = "train", opts: { endOverride?: Map<string, number>; shift?: number; lead?: number; only?: boolean } = {}) {
  const { occAt, used } = (occCache ??= await buildOcc3());
  const ex = JSON.parse(readFileSync("data/processed/exit-samples.json", "utf8")) as { holdoutFrom: string; samples: S[] };
  const cut = new Set<string>(JSON.parse(readFileSync("data/processed/_inout-incomplete-days.json", "utf8")).days);
  const evDays = new Set(ex.samples.map((s) => s.date));
  const quietAll: string[] = [];
  for (let t = Date.parse("2025-01-01T00:00:00Z"); ; t += 86400e3) {
    const d = new Date(t).toISOString().slice(0, 10);
    if (d > "2025-12-31") break;
    if (!evDays.has(d) && !cut.has(d)) quietAll.push(d);
  }
  const quiet = quietAll.filter((d) => d <= TRAIN_END);
  // 본 분석(계획 변경 1): 학습 기간 같은 요일 중앙값, 5일 미만이면 전체 요일
  const typicalTrain = Array.from({ length: 7 }, (_, w) => {
    const ds = quiet.filter((d) => dowOf(d) === w);
    const use = ds.length >= 5 ? ds : quiet;
    return Array.from({ length: 144 }, (_, b) => Math.round(med(use.map((d) => occAt(d, b)))));
  });
  const typ = (d: string, b: number) => {
    const bb = Math.min(143, Math.max(0, b));
    if (mode === "train") return typicalTrain[dowOf(d)][bb];
    const days = mode === "prev4w" ? 28 : 56;
    const from = new Date(Date.parse(d) - days * 86400e3).toISOString().slice(0, 10);
    const win = quietAll.filter((x) => x >= from && x < d);
    const same = win.filter((x) => dowOf(x) === dowOf(d));
    const use = same.length >= 3 ? same : win.length ? win : quiet;
    return Math.round(med(use.map((x) => occAt(x, bb))));
  };
  const rows: R[] = ex.samples.map((s) => {
    const e = (opts.endOverride?.get(s.date) ?? s.endBin) + (opts.shift ?? 0);
    const drop = Array.from({ length: K }, (_, k) => occAt(s.date, e + k) - occAt(s.date, e + k + 1));
    let pk = e - 6;
    for (let b = e - 6; b <= e + 3; b++) if (occAt(s.date, b) > occAt(s.date, pk)) pk = b;
    let floor = occAt(s.date, pk);
    for (let b = pk; b <= 156; b++) floor = Math.min(floor, occAt(s.date, b));
    const target = occAt(s.date, pk) - 0.9 * (occAt(s.date, pk) - floor);
    let done = pk;
    while (done <= 156 && occAt(s.date, done) > target) done++;
    return {
      ...s,
      X: occAt(s.date, e - (opts.lead ?? LEAD)) - typ(s.date, e - (opts.lead ?? LEAD)),
      Xpos: occAt(s.date, e) - typ(s.date, e),
      T: occAt(s.date, e) - occAt(s.date, e + H3),
      drop,
      clear90: (done - e) * 10,
      month: s.date.slice(0, 7),
      dow: dowOf(s.date),
      peak: argmax(drop),
      conc: concurrent5(s.date) ? 1 : 0,
    };
  });
  const kept = opts.only && opts.endOverride ? rows.filter((s) => opts.endOverride!.has(s.date)) : rows;
  return { rows: kept, train: kept.filter((s) => s.set === "train"), test: kept.filter((s) => s.set !== "train"), quiet, used };
}

export type Pred = { T: number; curve: number[] };
export type Model = (s: R, x: number) => Pred;
/** validate-nowcast 의 fit 과 같다 + 사전 정보 모델 P(ops-targets 계획) */
export function fit(pool: R[]) {
  const pos = pool.filter((s) => s.T > 0);
  const shape = Array.from({ length: K }, (_, k) => mean(pos.map((s) => s.drop[k] / s.T)));
  const meanCurve = Array.from({ length: K }, (_, k) => mean(pool.map((s) => s.drop[k])));
  const a = pool.reduce((s, r) => s + r.X * r.T, 0) / pool.reduce((s, r) => s + r.X * r.X, 0);
  const b = ols(pool.map((s) => [1, s.X, (s.seats ?? 0) / 1000, s.dayType === "weekend" ? 1 : 0]), pool.map((s) => s.T));
  const c = ols(pool.map((s) => [1, (s.seats ?? 0) / 1000, s.dayType === "weekend" ? 1 : 0, s.conc, s.weather === "rain" ? 1 : 0]), pool.map((s) => s.T));
  const seatRatio = med(pool.filter((s) => s.seats).map((s) => s.T / s.seats!));
  const grp = (s: R) => {
    const { t, g } = groupOf(pool, `${s.scale}|${s.dayType}|${s.weather}`);
    return { t, n: g.length, medT: med(g.map((r) => r.T)), medX: med(g.map((r) => r.X)), g, p50: Array.from({ length: K }, (_, k) => med(g.map((r) => r.drop[k]))) };
  };
  const models: Record<string, Model> = {
    M1: (_s, x) => ({ T: a * x, curve: shape.map((v) => v * a * x) }),
    M2: (s, x) => {
      const T = b[0] + b[1] * x + (b[2] * (s.seats ?? 0)) / 1000 + b[3] * (s.dayType === "weekend" ? 1 : 0);
      return { T, curve: shape.map((v) => v * T) };
    },
    M3: (s, x) => {
      const g = grp(s);
      const ratio = g.medX > 0 ? x / g.medX : 1;
      return { T: g.medT * ratio, curve: g.p50.map((v) => v * ratio) };
    },
    mean: () => ({ T: mean(pool.map((s) => s.T)), curve: meanCurve }),
    prior: (s) => {
      const g = grp(s);
      return { T: g.medT, curve: g.p50 };
    },
    seat: (s) => {
      const T = (s.seats ?? 0) * seatRatio;
      return { T, curve: shape.map((v) => v * T) };
    },
    P: (s) => {
      const T = c[0] + (c[1] * (s.seats ?? 0)) / 1000 + c[2] * (s.dayType === "weekend" ? 1 : 0) + c[3] * s.conc + c[4] * (s.weather === "rain" ? 1 : 0);
      return { T, curve: grp(s).p50 };
    },
  };
  return { models, grp, params: { a, b, c, shape, meanCurve, seatRatio } };
}
export const errT = (p: Pred, s: R) => Math.abs(p.T - s.T);
export const errC = (p: Pred, s: R) => mean(p.curve.map((v, k) => Math.abs(v - s.drop[k])));

/** 월(또는 2주) 단위 전진 교차검증 예측 — 각 블록을 그 이전 블록 전부로 학습 */
export function forwardCV(train: R[], block: "month" | "2w" = "month", fromMonth = "2025-03") {
  const key = (s: R) => (block === "month" ? s.month : `${s.month}-${+s.date.slice(8, 10) <= 15 ? "a" : "b"}`);
  const blocks = [...new Set(train.map(key))].filter((k) => k >= fromMonth).sort();
  const out: { s: R; pool: R[]; F: ReturnType<typeof fit> }[] = [];
  for (const k of blocks) {
    const pool = train.filter((s) => key(s) < k);
    if (pool.length < 5) continue;
    const F = fit(pool);
    for (const s of train.filter((r) => key(r) === k)) out.push({ s, pool, F });
  }
  return out;
}
