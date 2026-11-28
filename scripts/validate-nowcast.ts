/**
 * 실시간 보정 나우캐스트 검증 — 계획: docs/analysis-plan/nowcast.md (계산 전 커밋, 해시 HASHES.md)
 * 사용: npx tsx scripts/validate-nowcast.ts
 *  → data/processed/nowcast-validation.json · data/processed/nowcast-model.json(오늘 적용용 고정 파라미터) · docs/nowcast-validation.md
 */
import { readFileSync, writeFileSync } from "node:fs";
import { performsOn, startTimesOn } from "../lib/model/kopisSchedule";
import { buildOcc3 } from "./_occ3";

const SEED = 20261129;
const B = 4000;
const K = 12;
const LEAD = 10; // 종료 100분 전
const H3 = 18; // 종료 후 180분
const TRAIN_END = "2025-09-12";
const CMD = "`npx tsx scripts/validate-nowcast.ts`";

type S = {
  date: string;
  title: string;
  scale: string;
  dayType: string;
  weather: string;
  endBin: number;
  seats?: number;
  set: string;
};
type R = S & {
  X: number;
  Xpos: number;
  T: number;
  drop: number[];
  clear90: number;
  month: string;
  dow: number;
};

const pct = (a: number[], p: number) => {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y);
  const i = (s.length - 1) * p;
  return s[Math.floor(i)] + (s[Math.ceil(i)] - s[Math.floor(i)]) * (i - Math.floor(i));
};
const med = (a: number[]) => pct(a, 0.5);
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const r1 = (x: number) => Math.round(x * 10) / 10;
const r3 = (x: number) => Math.round(x * 1000) / 1000;
function rng(seed: number) {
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
function boot(d: number[]) {
  const r = rng(SEED);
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
function holm(ps: number[]) {
  const order = ps.map((p, i) => [p, i] as const).sort((a, b) => a[0] - b[0]);
  const adj = new Array(ps.length).fill(0);
  let run = 0;
  order.forEach(([p, i], r) => {
    run = Math.max(run, Math.min(1, (ps.length - r) * p));
    adj[i] = run;
  });
  return adj;
}
/** 최소제곱(정규방정식, 가우스 소거) */
function ols(X: number[][], y: number[]) {
  const p = X[0].length;
  const A = Array.from({ length: p }, (_, i) =>
    Array.from({ length: p + 1 }, (_, j) =>
      j < p ? X.reduce((s, r) => s + r[i] * r[j], 0) : X.reduce((s, r, n) => s + r[i] * y[n], 0),
    ),
  );
  for (let c = 0; c < p; c++) {
    let piv = c;
    for (let r = c + 1; r < p; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    [A[c], A[piv]] = [A[piv], A[c]];
    for (let r = 0; r < p; r++) {
      if (r === c || !A[c][c]) continue;
      const f = A[r][c] / A[c][c];
      for (let j = c; j <= p; j++) A[r][j] -= f * A[c][j];
    }
  }
  return A.map((row, i) => (row[i] ? row[p] / row[i] : 0));
}
const TRIES = (k: string) => {
  const [a, b, c] = k.split("|");
  return [k, `${a}|*|${c}`, `${a}|${b}|*`, `${a}|*|*`, "*|*|*"];
};
const inGroup = (s: R, t: string) => {
  const [a, b, c] = t.split("|");
  return (a === "*" || s.scale === a) && (b === "*" || s.dayType === b) && (c === "*" || s.weather === c);
};
function groupOf(pool: R[], key: string) {
  for (const t of TRIES(key)) {
    const g = pool.filter((s) => inGroup(s, t));
    if (g.length >= 3) return { t, g };
  }
  return { t: "*|*|*", g: pool };
}

type Pred = { T: number; curve: number[] };
type Model = (s: R, x: number) => Pred;
/** 학습 표본으로 후보·기준을 모두 맞춘다 */
function fit(pool: R[]) {
  const pos = pool.filter((s) => s.T > 0);
  const shape = Array.from({ length: K }, (_, k) => mean(pos.map((s) => s.drop[k] / s.T)));
  const meanCurve = Array.from({ length: K }, (_, k) => mean(pool.map((s) => s.drop[k])));
  const a = pool.reduce((s, r) => s + r.X * r.T, 0) / pool.reduce((s, r) => s + r.X * r.X, 0);
  const b = ols(pool.map((s) => [1, s.X, (s.seats ?? 0) / 1000, s.dayType === "weekend" ? 1 : 0]), pool.map((s) => s.T));
  const seatRatio = med(pool.filter((s) => s.seats).map((s) => s.T / s.seats!));
  const grp = (s: R) => {
    const { t, g } = groupOf(pool, `${s.scale}|${s.dayType}|${s.weather}`);
    return {
      t,
      n: g.length,
      medT: med(g.map((r) => r.T)),
      medX: med(g.map((r) => r.X)),
      p50: Array.from({ length: K }, (_, k) => med(g.map((r) => r.drop[k]))),
    };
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
  };
  return { models, params: { a, b, shape, meanCurve, seatRatio, meanT: mean(pool.map((s) => s.T)) }, grp };
}
const errT = (p: Pred, s: R) => Math.abs(p.T - s.T);
const errC = (p: Pred, s: R) => mean(p.curve.map((v, k) => Math.abs(v - s.drop[k])));

async function main() {
  const { occAt, used } = await buildOcc3();
  const ex = JSON.parse(readFileSync("data/processed/exit-samples.json", "utf8")) as { holdoutFrom: string; samples: S[] };
  const cut = new Set<string>(JSON.parse(readFileSync("data/processed/_inout-incomplete-days.json", "utf8")).days);
  const evDays = new Set(ex.samples.map((s) => s.date));

  // 평소값: 학습 기간(~09-12)의 비행사·완전한 날, 같은 요일·같은 칸 중앙값 (홀드아웃 기간은 쓰지 않는다)
  const quiet: string[] = [];
  for (let t = Date.parse("2025-01-01T00:00:00Z"); ; t += 86400e3) {
    const d = new Date(t).toISOString().slice(0, 10);
    if (d > TRAIN_END) break;
    if (!evDays.has(d) && !cut.has(d)) quiet.push(d);
  }
  // 계획 변경 1: 같은 요일 비행사일이 5일 미만이면 같은 시각 전체 요일 중앙값으로 대신(학습 기간 비행사 일요일 0일)
  const typical = Array.from({ length: 7 }, (_, w) => {
    const ds = quiet.filter((d) => dow(d) === w);
    const use = ds.length >= 5 ? ds : quiet;
    return Array.from({ length: 144 }, (_, b) => Math.round(med(use.map((d) => occAt(d, b)))));
  });
  const typicalFallback = [0, 1, 2, 3, 4, 5, 6].filter((w) => quiet.filter((d) => dow(d) === w).length < 5);
  const typ = (d: string, b: number) => typical[dow(d)][Math.min(143, Math.max(0, b))];

  const rows: R[] = ex.samples.map((s) => {
    const e = s.endBin;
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
      X: occAt(s.date, e - LEAD) - typ(s.date, e - LEAD),
      Xpos: occAt(s.date, e) - typ(s.date, e),
      T: occAt(s.date, e) - occAt(s.date, e + H3),
      drop,
      clear90: (done - e) * 10,
      month: s.date.slice(0, 7),
      dow: dow(s.date),
    };
  });
  const train = rows.filter((s) => s.set === "train");
  const test = rows.filter((s) => s.set !== "train");

  // 1) 월 단위 전진 교차검증(학습 기간 안)
  const CANDS = ["M1", "M2", "M3"];
  const ALL = [...CANDS, "mean", "prior", "seat"];
  const cvErr: Record<string, number[]> = Object.fromEntries(ALL.map((m) => [m, []]));
  const cvMae: Record<string, number[]> = Object.fromEntries(ALL.map((m) => [m, []]));
  const cvPred: { s: R; err: Record<string, number> }[] = [];
  const months = [...new Set(train.map((s) => s.month))].filter((m) => m >= "2025-03").sort();
  for (const m of months) {
    const pool = train.filter((s) => s.month < m);
    if (pool.length < 5) continue;
    const { models } = fit(pool);
    for (const s of train.filter((r) => r.month === m)) {
      const err: Record<string, number> = {};
      for (const k of ALL) {
        const p = models[k](s, s.X);
        cvErr[k].push(errT(p, s));
        cvMae[k].push(errC(p, s));
        err[k] = errT(p, s);
      }
      cvPred.push({ s, err });
    }
  }
  const cvMean = Object.fromEntries(ALL.map((k) => [k, mean(cvErr[k])]));
  const best = Math.min(...CANDS.map((k) => cvMean[k]));
  const chosen = ["M1", "M3", "M2"].find((k) => cvMean[k] <= best * 1.01)!;

  // 2) 홀드아웃 1회
  const F = fit(train);
  const hold = test.map((s) => {
    const o: Record<string, { T: number; e: number; mae: number }> = {};
    for (const k of ALL) {
      const p = F.models[k](s, s.X);
      o[k] = { T: p.T, e: errT(p, s), mae: errC(p, s) };
    }
    return { s, o };
  });
  const BASES = ["mean", "prior", "seat"];
  const testT = (metric: "e" | "mae") => {
    const bs = BASES.map((b) => boot(hold.map((h) => h.o[b][metric] - h.o[chosen][metric])));
    const adj = holm(bs.map((x) => x.p));
    return BASES.map((b, i) => ({ base: b, ...bs[i], pHolm: adj[i] }));
  };
  const primary = testT("e");
  const secondary = testT("mae");

  // 3) 대조 실험(홀드아웃)
  const r = rng(SEED + 1);
  const perm = test.map((_, i) => i);
  for (let i = perm.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  const negErr = test.map((s, i) => errT(F.models[chosen](s, test[perm[i]].X), s));
  const negBoot = boot(test.map((s, i) => Math.abs(F.models.mean(s, 0).T - s.T) - negErr[i]));
  // 양성: 종료 시각 초과 재차(Xpos)로 같은 형식(M1)을 학습
  const aPos = train.reduce((t, s) => t + s.Xpos * s.T, 0) / train.reduce((t, s) => t + s.Xpos * s.Xpos, 0);
  const posErr = test.map((s) => Math.abs(aPos * s.Xpos - s.T));
  const posBoot = boot(test.map((s, i) => Math.abs(F.models.mean(s, 0).T - s.T) - posErr[i]));

  // 4) 동시 공연일(KOPIS 2025: 대형 공연장 2곳 이상, 시작 ±60분)
  const kop = JSON.parse(readFileSync("data/processed/kopis-history-2025.json", "utf8")) as {
    shows: { hallId: string; hall: string; from: string; to: string; schedule?: string }[];
  };
  const BIG = new Set(["FC001247-01", "FC001247-02", "FC001247-03", "FC001247-07", "FC001247-08"]);
  const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  const concurrent = (d: string) => {
    const on = kop.shows.filter((x) => BIG.has(x.hallId) && x.from <= d && d <= x.to && performsOn(x.schedule, d));
    for (const a of on)
      for (const b of on)
        if (a.hallId < b.hallId)
          for (const ta of startTimesOn(a.schedule, d))
            for (const tb of startTimesOn(b.schedule, d)) if (Math.abs(toMin(ta) - toMin(tb)) <= 60) return true;
    return false;
  };
  const allPred = [
    ...cvPred.map((c) => ({ date: c.s.date, set: "cv", err: c.err })),
    ...hold.map((h) => ({ date: h.s.date, set: "holdout", err: Object.fromEntries(ALL.map((k) => [k, h.o[k].e])) })),
  ];
  const conc = allPred.filter((p) => concurrent(p.date));
  const concSummary = {
    n: conc.length,
    dates: conc.map((c) => `${c.date}(${c.set})`),
    errT: Object.fromEntries(ALL.map((k) => [k, conc.length ? r1(mean(conc.map((c) => c.err[k]))) : null])),
  };

  // 5) 오늘 적용용 고정 파라미터(학습 77건으로 맞춘 것 — 홀드아웃은 맞춤에 안 씀)
  const groups: Record<string, { n: number; medT: number; medX: number; p50: number[] }> = {};
  for (const sc of ["large", "medium", "small", "*"])
    for (const dt of ["weekday", "weekend", "*"])
      for (const w of ["clear", "rain", "*"]) {
        const t = `${sc}|${dt}|${w}`;
        const g = train.filter((s) => inGroup(s, t));
        if (g.length >= 3)
          groups[t] = {
            n: g.length,
            medT: med(g.map((s) => s.T)),
            medX: med(g.map((s) => s.X)),
            p50: Array.from({ length: K }, (_, k) => med(g.map((s) => s.drop[k]))),
          };
      }
  const model = {
    plan: "docs/analysis-plan/nowcast.md",
    chosen,
    leadMin: LEAD * 10,
    horizonMin: H3 * 10,
    fittedOn: `학습 표본 ${train.length}건(~${TRAIN_END})`,
    params: { ...F.params, a: F.params.a, b: F.params.b },
    groups,
    typical: { rule: "같은 요일 비행사·완전한 날(2025-01-01~2025-09-12) 같은 10분 칸 재차 중앙값. 그 요일 비행사일이 5일 미만이면 전체 요일 중앙값(계획 변경 1)", days: quiet.length, fallbackDow: typicalFallback, byDow: typical },
    generatedBy: CMD,
  };
  writeFileSync("data/processed/nowcast-model.json", JSON.stringify(model) + "\n");

  const out = {
    generatedAt: new Date().toISOString(),
    command: CMD,
    vehiclesUsed: used,
    n: { train: train.length, holdout: test.length, cv: cvErr.M1.length },
    cv: { months, errT: Object.fromEntries(ALL.map((k) => [k, r1(cvMean[k])])), mae: Object.fromEntries(ALL.map((k) => [k, r1(mean(cvMae[k]))])), chosen },
    holdout: {
      errT: Object.fromEntries(ALL.map((k) => [k, r1(mean(hold.map((h) => h.o[k].e)))])),
      mae: Object.fromEntries(ALL.map((k) => [k, r1(mean(hold.map((h) => h.o[k].mae)))])),
      meanT: r1(mean(test.map((s) => s.T))),
      primary: primary.map((x) => ({ ...x, diff: r1(x.diff), lo: r1(x.lo), hi: r1(x.hi), p: r3(x.p), pHolm: r3(x.pHolm) })),
      secondary: secondary.map((x) => ({ ...x, diff: r1(x.diff), lo: r1(x.lo), hi: r1(x.hi), p: r3(x.p), pHolm: r3(x.pHolm) })),
    },
    controls: {
      negative: { errT: r1(mean(negErr)), vsMean: { diff: r1(negBoot.diff), lo: r1(negBoot.lo), hi: r1(negBoot.hi), p: r3(negBoot.p) } },
      positive: { errT: r1(mean(posErr)), vsMean: { diff: r1(posBoot.diff), lo: r1(posBoot.lo), hi: r1(posBoot.hi), p: r3(posBoot.p) } },
    },
    concurrent: concSummary,
    corrXT: r3(
      (() => {
        const mx = mean(train.map((s) => s.X)), mt = mean(train.map((s) => s.T));
        const c = train.reduce((t, s) => t + (s.X - mx) * (s.T - mt), 0);
        return c / Math.sqrt(train.reduce((t, s) => t + (s.X - mx) ** 2, 0) * train.reduce((t, s) => t + (s.T - mt) ** 2, 0));
      })(),
    ),
  };
  writeFileSync("data/processed/nowcast-validation.json", JSON.stringify(out, null, 1) + "\n");

  const nm: Record<string, string> = { M1: "M1 초과재차×상수", M2: "M2 선형(초과재차+좌석+주말)", M3: "M3 기존 곡선×초과재차 비율", mean: "기준 a 평균", prior: "기존 모델(그룹 중앙값)", seat: "기준 c 좌석 비례" };
  const sig = (x: { pHolm: number; diff: number }) => (x.pHolm < 0.01 ? "유의(0.01)" : x.pHolm < 0.05 ? "유의(0.05)" : "유의하지 않음");
  const md = [
    "# 나우캐스트 검증 결과",
    "",
    `모든 수치는 ${CMD} 출력이다(${out.generatedAt}). 계획: [analysis-plan/nowcast.md](analysis-plan/nowcast.md)(계산 전 커밋).`,
    "",
    `- 양: 동2·남2·북2 세 구역 재차. 입력 X = 종료 100분 전 재차 − 같은 요일·시각 평소값. 목표 T = 종료 후 3시간 재차 감소량.`,
    `- 학습 ${train.length}건 · 홀드아웃 ${test.length}건(2025-09-13~, 한 번만 평가) · 교차검증 예측 ${out.n.cv}건(${months[0]}~${months.at(-1)}, 월 단위 전진). 학습 X–T 상관 ${out.corrXT}.`,
    "",
    "## 1. 모델 선택(학습 기간 교차검증, T 절대오차 평균)",
    "",
    "| 모델 | T 오차 | 10분 MAE |",
    "|---|---|---|",
    ...ALL.map((k) => `| ${nm[k]}${k === chosen ? " **← 채택**" : ""} | ${out.cv.errT[k]} | ${out.cv.mae[k]} |`),
    "",
    `## 2. 홀드아웃(${test.length}건, 실제 T 평균 ${out.holdout.meanT})`,
    "",
    "| 모델 | T 오차 | 10분 MAE |",
    "|---|---|---|",
    ...ALL.map((k) => `| ${nm[k]}${k === chosen ? " **(채택)**" : ""} | ${out.holdout.errT[k]} | ${out.holdout.mae[k]} |`),
    "",
    `### 검정: 채택(${chosen}) 대 기준 — 차이 = 기준 오차 − 채택 오차(양수면 채택이 나음), 부트스트랩 ${B}회·시드 ${SEED}·Holm 3개`,
    "",
    "| 지표 | 기준 | 차이 | 95% CI | p | p(Holm) | 판정 |",
    "|---|---|---|---|---|---|---|",
    ...out.holdout.primary.map((x) => `| T 오차(주) | ${nm[x.base]} | ${x.diff} | [${x.lo}, ${x.hi}] | ${x.p} | ${x.pHolm} | ${sig(x)} |`),
    ...out.holdout.secondary.map((x) => `| 10분 MAE(보조) | ${nm[x.base]} | ${x.diff} | [${x.lo}, ${x.hi}] | ${x.p} | ${x.pHolm} | ${sig(x)} |`),
    "",
    "## 3. 대조 실험(홀드아웃, 기준 a 대비)",
    "",
    `- 음성(X를 행사 간에 섞음): T 오차 ${out.controls.negative.errT}, 기준 a 대비 차이 ${out.controls.negative.vsMean.diff} [${out.controls.negative.vsMean.lo}, ${out.controls.negative.vsMean.hi}], p ${out.controls.negative.vsMean.p} — 나아지면 안 된다.`,
    `- 양성(종료 시각 초과 재차를 입력): T 오차 ${out.controls.positive.errT}, 기준 a 대비 차이 ${out.controls.positive.vsMean.diff} [${out.controls.positive.vsMean.lo}, ${out.controls.positive.vsMean.hi}], p ${out.controls.positive.vsMean.p} — 크게 나아져야 한다.`,
    "",
    `## 4. 동시 공연일(대형 공연장 2곳 이상 시작 ±60분, 교차검증+홀드아웃 예측 ${concSummary.n}건)`,
    "",
    concSummary.n ? `T 오차: ${ALL.map((k) => `${nm[k]} ${concSummary.errT[k]}`).join(" · ")}. 날짜: ${concSummary.dates.join(", ")}` : "해당 날 없음",
    "",
    "## 한계",
    "",
    "- 실시간 API `parking_sum`과 2025 원본으로 재구성한 세 구역 재차가 같은 수준인지는 겹치는 기간이 없어 확인하지 못했다(평소값을 빼서 수준 차이는 일부 상쇄되지만 배율 차이는 남는다).",
    "- 표본 종료 시각은 출차 급증으로 판정한 값이고, 오늘은 예정 종료 시각을 쓴다.",
    "- 홀드아웃 18건은 작다. 유의하지 않음은 '같다'가 아니라 '구분할 만큼 표본이 없다'이다.",
    "",
  ];
  writeFileSync("docs/nowcast-validation.md", md.join("\n"));
  console.log(JSON.stringify({ cv: out.cv, holdout: out.holdout, controls: out.controls, concurrent: concSummary, corr: out.corrXT }, null, 1));
}
void main();
