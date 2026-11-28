/**
 * 운영 목표 지표 검증 — 계획: docs/analysis-plan/ops-targets.md (계산 전 커밋)
 * 사용: npx tsx scripts/validate-ops.ts
 *  → data/processed/ops-validation.json · data/processed/full-model.json(앱 적용용) · docs/ops-validation.md
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dayType, isHoliday } from "../lib/time";
import { B, SEED, TRAIN_END, boot, buildRows, dayShows, errT, fit, holm, mean, pct, r1, r3, rng, solve } from "./_nowcast-core";

const CMD = "`npx tsx scripts/validate-ops.ts`";
const HOLD_END = "2025-12-07";
type Lk = { date: string; hour: number; parked: number | null; rainMm: number | null };
type Day = { date: string; month: string; y: number; maxPct: number; x: number[]; event: number; seatsSum: number; set: "train" | "holdout" };
const FEAT = ["대형 공연 수", "좌석 합/1000", "동시 공연", "주말·공휴일", "첫 시작 시각", "강수"];

const sig = (z: number) => 1 / (1 + Math.exp(-z));
/** L2 정규화 로지스틱(절편 제외 벌점) / Firth(제프리스 사전) — 뉴턴법 */
function logistic(X: number[][], y: number[], mode: { l2?: number; firth?: boolean }) {
  const p = X[0].length;
  let beta = new Array(p).fill(0);
  for (let it = 0; it < 100; it++) {
    const pr = X.map((r) => sig(r.reduce((s, v, j) => s + v * beta[j], 0)));
    const w = pr.map((q) => Math.max(1e-9, q * (1 - q)));
    const H = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => X.reduce((s, r, n) => s + r[i] * r[j] * w[n], 0) + (mode.l2 && i === j && i > 0 ? mode.l2 : 0)));
    let adj = new Array(X.length).fill(0);
    if (mode.firth) {
      // h_n = w_n x_n' H^-1 x_n
      const Hinv = Array.from({ length: p }, (_, j) => solve(H, Array.from({ length: p }, (_, i) => (i === j ? 1 : 0))));
      adj = X.map((r, n) => {
        let q = 0;
        for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) q += r[i] * Hinv[j][i] * r[j];
        return w[n] * q * (0.5 - pr[n]);
      });
    }
    const g = Array.from({ length: p }, (_, i) => X.reduce((s, r, n) => s + r[i] * (y[n] - pr[n] + adj[n]), 0) - (mode.l2 && i > 0 ? mode.l2 * beta[i] : 0));
    const step = solve(H, g);
    beta = beta.map((b, i) => b + step[i]);
    if (Math.max(...step.map(Math.abs)) < 1e-8) break;
  }
  return beta;
}
function auc(p: number[], y: number[]) {
  const pos = p.filter((_, i) => y[i] === 1), neg = p.filter((_, i) => y[i] === 0);
  if (!pos.length || !neg.length) return NaN;
  let s = 0;
  for (const a of pos) for (const b of neg) s += a > b ? 1 : a === b ? 0.5 : 0;
  return s / (pos.length * neg.length);
}
type Fitted = (d: Day) => number;
function fitAll(pool: Day[]) {
  const mu = FEAT.map((_, j) => mean(pool.map((d) => d.x[j])));
  const sd = FEAT.map((_, j) => Math.sqrt(mean(pool.map((d) => (d.x[j] - mu[j]) ** 2))) || 1);
  const z = (d: Day) => [1, ...d.x.map((v, j) => (v - mu[j]) / sd[j])];
  const X = pool.map(z), y = pool.map((d) => d.y);
  const m: Record<string, Fitted> = {};
  const betas: Record<string, number[]> = {};
  for (const l of [0.01, 0.1, 1, 10]) {
    const b = logistic(X, y, { l2: l });
    betas[`L2(λ=${l})`] = b;
    m[`L2(λ=${l})`] = (d) => sig(z(d).reduce((s, v, j) => s + v * b[j], 0));
  }
  const bf = logistic(X, y, { firth: true });
  betas.Firth = bf;
  m.Firth = (d) => sig(z(d).reduce((s, v, j) => s + v * bf[j], 0));
  // 단순 규칙: 좌석 합 ≥ t (Youden 최대)
  const ts = [...new Set(pool.map((d) => d.seatsSum))].sort((a, b) => a - b);
  let best = { t: Infinity, j: -1 };
  const P = pool.filter((d) => d.y).length, N = pool.length - P;
  for (const t of ts) {
    const tp = pool.filter((d) => d.y && d.seatsSum >= t).length, fp = pool.filter((d) => !d.y && d.seatsSum >= t).length;
    const j = (P ? tp / P : 0) - (N ? fp / N : 0);
    if (j > best.j) best = { t, j };
  }
  const hi = pool.filter((d) => d.seatsSum >= best.t), lo = pool.filter((d) => d.seatsSum < best.t);
  const rHi = hi.length ? mean(hi.map((d) => d.y)) : 0, rLo = lo.length ? mean(lo.map((d) => d.y)) : 0;
  m.rule = (d) => (d.seatsSum >= best.t ? rHi : rLo);
  const ev = pool.filter((d) => d.event), ne = pool.filter((d) => !d.event);
  const rEv = ev.length ? mean(ev.map((d) => d.y)) : 0, rNe = ne.length ? mean(ne.map((d) => d.y)) : 0;
  m.base = (d) => (d.event ? rEv : rNe);
  return { m, params: { mu, sd, betas, rule: { t: best.t, rHi, rLo }, base: { rEv, rNe } } };
}

async function main() {
  const linked = (JSON.parse(readFileSync("data/processed/linked.json", "utf8")) as { items: Lk[] }).items;
  const byDate = new Map<string, Lk[]>();
  for (const r of linked) (byDate.get(r.date) ?? byDate.set(r.date, []).get(r.date)!).push(r);
  const complete = [...byDate.entries()].filter(([d, hs]) => hs.filter((h) => h.parked != null).length === 24 && d <= HOLD_END).map(([d]) => d).sort();
  const trainVals = complete.filter((d) => d <= TRAIN_END).flatMap((d) => byDate.get(d)!.map((h) => h.parked!));
  const cap = pct(trainVals, 0.98);
  const feats = new Map(complete.map((d) => [d, dayShows(d)]));
  const mk = (thr: number): Day[] =>
    complete.map((d) => {
      const s = feats.get(d)!;
      const hs = byDate.get(d)!;
      const mx = Math.max(...hs.map((h) => h.parked!));
      const rain = hs.reduce((a, h) => a + (h.rainMm ?? 0), 0) > 0 ? 1 : 0;
      return {
        date: d,
        month: d.slice(0, 7),
        y: mx >= cap * thr ? 1 : 0,
        maxPct: mx / cap,
        x: [s.nBig, s.seatsSum / 1000, s.concurrent ? 1 : 0, dayType(d) === "weekend" || isHoliday(d) ? 1 : 0, s.firstStartHour, rain],
        event: s.nBig > 0 ? 1 : 0,
        seatsSum: s.seatsSum,
        set: d <= TRAIN_END ? "train" : "holdout",
      };
    });

  function run(thr: number, opts: { shuffle?: boolean; positive?: boolean } = {}) {
    let days = mk(thr);
    if (opts.positive) days = days.map((d) => ({ ...d, x: [...d.x.slice(0, 5), d.maxPct] })); // 양성 대조: 강수 자리에 정답에 가까운 값
    const train = days.filter((d) => d.set === "train");
    let test = days.filter((d) => d.set === "holdout");
    if (opts.shuffle) {
      const r = rng(SEED + 1);
      const xs = test.map((d) => d.x);
      for (let i = xs.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [xs[i], xs[j]] = [xs[j], xs[i]];
      }
      test = test.map((d, i) => ({ ...d, x: xs[i], seatsSum: xs[i][1] * 1000, event: xs[i][0] > 0 ? 1 : 0 }));
    }
    // 월 단위 전진 교차검증(2~9월)
    const cv: Record<string, number[]> = {};
    for (const m of [...new Set(train.map((d) => d.month))].filter((m) => m >= "2025-02").sort()) {
      const pool = train.filter((d) => d.month < m);
      if (!pool.some((d) => d.y)) continue;
      const { m: M } = fitAll(pool);
      for (const d of train.filter((x) => x.month === m)) for (const [k, f] of Object.entries(M)) (cv[k] ??= []).push((f(d) - d.y) ** 2);
    }
    const cvBrier = Object.fromEntries(Object.entries(cv).map(([k, v]) => [k, mean(v)]));
    const cands = Object.keys(cvBrier).filter((k) => k !== "base");
    const chosen = cands.sort((a, b) => cvBrier[a] - cvBrier[b])[0];
    const F = fitAll(train);
    const pr = (k: string) => test.map((d) => F.m[k](d));
    const y = test.map((d) => d.y);
    const brier = (k: string) => mean(pr(k).map((p, i) => (p - y[i]) ** 2));
    const ks = [chosen, "rule", "base"];
    const hold = Object.fromEntries(ks.map((k) => [k, { brier: r3(brier(k)), auc: r3(auc(pr(k), y)) }]));
    const se = (k: string) => pr(k).map((p, i) => (p - y[i]) ** 2);
    const bases = ["base", "rule"].filter((b) => b !== chosen);
    const bt = bases.map((b) => boot(se(b).map((v, i) => v - se(chosen)[i])));
    const adj = holm(bt.map((x) => x.p));
    // AUC 차이 부트스트랩(날짜 재표집)
    const aucBoot = bases.map((b) => {
      const r = rng(SEED);
      const pc = pr(chosen), pb = pr(b);
      const ms: number[] = [];
      for (let it = 0; it < B; it++) {
        const idx = test.map(() => Math.floor(r() * test.length));
        const v = auc(idx.map((i) => pc[i]), idx.map((i) => y[i])) - auc(idx.map((i) => pb[i]), idx.map((i) => y[i]));
        if (Number.isFinite(v)) ms.push(v);
      }
      const le = ms.filter((x) => x <= 0).length / ms.length, ge = ms.filter((x) => x >= 0).length / ms.length;
      return { diff: auc(pc, y) - auc(pb, y), lo: pct(ms, 0.025), hi: pct(ms, 0.975), p: Math.min(1, 2 * Math.min(le, ge)) };
    });
    const adjA = holm(aucBoot.map((x) => x.p));
    const calib = [0, 0.2, 0.4, 0.6, 0.8].map((lo) => {
      const idx = pr(chosen).map((p, i) => [p, i] as const).filter(([p]) => p >= lo && (lo === 0.8 ? p <= 1 : p < lo + 0.2));
      return { bin: `${lo.toFixed(1)}–${(lo + 0.2).toFixed(1)}`, n: idx.length, meanP: idx.length ? r3(mean(idx.map(([p]) => p))) : null, observed: idx.length ? r3(mean(idx.map(([, i]) => y[i]))) : null };
    });
    return {
      thr,
      n: { train: train.length, holdout: test.length, fullTrain: train.filter((d) => d.y).length, fullHoldout: y.filter(Boolean).length },
      cvBrier: Object.fromEntries(Object.entries(cvBrier).map(([k, v]) => [k, r3(v)])),
      chosen,
      holdout: hold,
      brierTests: bases.map((b, i) => ({ base: b, diff: r3(bt[i].diff), lo: r3(bt[i].lo), hi: r3(bt[i].hi), p: r3(bt[i].p), pHolm: r3(adj[i]) })),
      aucTests: bases.map((b, i) => ({ base: b, diff: r3(aucBoot[i].diff), lo: r3(aucBoot[i].lo), hi: r3(aucBoot[i].hi), p: r3(aucBoot[i].p), pHolm: r3(adjA[i]) })),
      calibration: calib,
      F,
      trainDates: train.map((d) => d.date),
    };
  }

  const main69 = run(0.69);
  const sens = [0.65, 0.73].map((t) => run(t));
  const neg = run(0.69, { shuffle: true });
  const pos = run(0.69, { positive: true });

  // 3) 총 출차량·피크 시각(사전 정보만, 행사 표본)
  const { train, test } = await buildRows("train");
  const Fx = fit(train);
  const ksT = ["P", "mean", "prior"];
  const eT = (k: string) => test.map((s) => errT(Fx.models[k](s, s.X), s));
  const peakPred = (k: string, s: (typeof test)[number]) => {
    if (k === "mean") return Fx.params.meanCurve.indexOf(Math.max(...Fx.params.meanCurve));
    const g = Fx.grp(s).p50;
    return g.indexOf(Math.max(...g));
  };
  const ePk = (k: string) => test.map((s) => Math.abs(peakPred(k, s) - s.peak) * 10);
  const tT = ["mean", "prior"].map((b) => boot(eT(b).map((v, i) => v - eT("P")[i])));
  const aT = holm(tT.map((x) => x.p));
  const tP = ["mean"].map((b) => boot(ePk(b).map((v, i) => v - ePk("prior")[i])));
  const exitRes = {
    n: test.length,
    errT: Object.fromEntries(ksT.map((k) => [k, r1(mean(eT(k)))])),
    tests: ["mean", "prior"].map((b, i) => ({ base: b, diff: r1(tT[i].diff), lo: r1(tT[i].lo), hi: r1(tT[i].hi), p: r3(tT[i].p), pHolm: r3(aT[i]) })),
    peakErrMin: { group: r1(mean(ePk("prior"))), mean: r1(mean(ePk("mean"))) },
    peakTest: { diff: r1(tP[0].diff), lo: r1(tP[0].lo), hi: r1(tP[0].hi), p: r3(tP[0].p) },
    coef: Fx.params.c.map(r3),
  };

  const strip = (r: ReturnType<typeof run>) => {
    const { F: _F, trainDates: _t, ...rest } = r; // eslint-disable-line @typescript-eslint/no-unused-vars
    return rest;
  };
  const out = { generatedAt: new Date().toISOString(), command: CMD, capacity: Math.round(cap), main: strip(main69), sensitivity: sens.map(strip), controls: { negative: strip(neg), positive: strip(pos) }, exit: exitRes };
  writeFileSync("data/processed/ops-validation.json", JSON.stringify(out, null, 1) + "\n");
  // 앱 적용용: 채택 모델(학습 기간 전체로 맞춤) 파라미터
  const P = main69.F.params;
  writeFileSync(
    "data/processed/full-model.json",
    JSON.stringify({ plan: "docs/analysis-plan/ops-targets.md", chosen: main69.chosen, threshold: 0.69, capacity: Math.round(cap), features: FEAT, mu: P.mu, sd: P.sd, beta: P.betas[main69.chosen] ?? null, rule: P.rule, base: P.base, holdout: main69.holdout[main69.chosen], holdoutBase: main69.holdout.base, test: main69.brierTests.find((x) => x.base === "base"), calibration: main69.calibration, nTrain: main69.n.train, generatedBy: CMD, fittedOn: `연계 데이터 완전한 날 ${main69.n.train}일(~${TRAIN_END})` }) + "\n",
  );

  const nm = (k: string) => ({ base: "기준 0: 행사일 평균 만차율", rule: "단순 규칙(좌석 합 임계값)" })[k] ?? k;
  const S = (x: { pHolm: number }) => (x.pHolm < 0.01 ? "유의(0.01)" : x.pHolm < 0.05 ? "유의(0.05)" : "유의하지 않음");
  const m = main69;
  const md = [
    "# 운영 목표 지표 검증 결과",
    "",
    `모든 수치는 ${CMD} 출력이다(${out.generatedAt}). 계획: [analysis-plan/ops-targets.md](analysis-plan/ops-targets.md)(계산 전 커밋).`,
    "",
    "## 1. 만차 확률 (하루 단위, 만차 = 그날 최대 재차 ≥ 용량 × 69%)",
    "",
    `- 용량 ${out.capacity}대(학습 기간 연계 시간값 98분위). 학습 ${m.n.train}일(만차 ${m.n.fullTrain}일) · 홀드아웃 ${m.n.holdout}일(만차 ${m.n.fullHoldout}일, ~${HOLD_END}).`,
    `- 교차검증 Brier(월 단위 전진): ${Object.entries(m.cvBrier).map(([k, v]) => `${nm(k)} ${v}`).join(" · ")} → **채택 ${m.chosen}**`,
    "",
    "| 모델(홀드아웃) | Brier | AUC |",
    "|---|---|---|",
    ...Object.entries(m.holdout).map(([k, v]) => `| ${nm(k)}${k === m.chosen ? " **(채택)**" : ""} | ${v.brier} | ${v.auc} |`),
    "",
    `검정(차이 = 기준 − 채택, Brier 는 양수면 채택이 나음 / AUC 는 채택 − 기준) · 날짜 단위 부트스트랩 ${B}회 · 시드 ${SEED} · Holm 2개(지표별)`,
    "",
    "| 지표 | 기준 | 차이 | 95% CI | p | p(Holm) | 판정 |",
    "|---|---|---|---|---|---|---|",
    ...m.brierTests.map((x) => `| Brier(주) | ${nm(x.base)} | ${x.diff} | [${x.lo}, ${x.hi}] | ${x.p} | ${x.pHolm} | ${S(x)} |`),
    ...m.aucTests.map((x) => `| AUC(보조) | ${nm(x.base)} | ${x.diff} | [${x.lo}, ${x.hi}] | ${x.p} | ${x.pHolm} | ${S(x)} |`),
    "",
    "보정표(홀드아웃, 채택 모델):",
    "",
    "| 예측 구간 | 날 수 | 평균 예측 | 실제 만차율 |",
    "|---|---|---|---|",
    ...m.calibration.map((c) => `| ${c.bin} | ${c.n} | ${c.meanP ?? "-"} | ${c.observed ?? "-"} |`),
    "",
    "### 민감도(만차 기준, 보정 없음)",
    "",
    "| 기준 | 채택 | 홀드아웃 Brier(채택/기준0) | AUC(채택/기준0) | Brier 차이 vs 기준0 [95% CI], p |",
    "|---|---|---|---|---|",
    ...[m, ...out.sensitivity].sort((a, b) => a.thr - b.thr).map((r) => {
      const t = r.brierTests.find((x) => x.base === "base")!;
      return `| ${Math.round(r.thr * 100)}% | ${r.chosen} | ${r.holdout[r.chosen].brier} / ${r.holdout.base.brier} | ${r.holdout[r.chosen].auc} / ${r.holdout.base.auc} | ${t.diff} [${t.lo}, ${t.hi}], ${t.p} |`;
    }),
    "",
    "### 대조 실험(69%)",
    "",
    `- 음성(홀드아웃 입력을 날짜 사이에서 섞음): 채택 Brier ${neg.holdout[neg.chosen].brier}, 기준0 ${neg.holdout.base.brier}, 차이 ${neg.brierTests.find((x) => x.base === "base")?.diff} [${neg.brierTests.find((x) => x.base === "base")?.lo}, ${neg.brierTests.find((x) => x.base === "base")?.hi}] — 나아지면 안 된다.`,
    `- 양성(그날 최대 재차/용량을 입력에 넣음): 채택 Brier ${pos.holdout[pos.chosen].brier}, AUC ${pos.holdout[pos.chosen].auc}, 기준0 대비 차이 ${pos.brierTests.find((x) => x.base === "base")?.diff} [${pos.brierTests.find((x) => x.base === "base")?.lo}, ${pos.brierTests.find((x) => x.base === "base")?.hi}], p ${pos.brierTests.find((x) => x.base === "base")?.p} — 크게 나아져야 한다.`,
    "",
    "**비교 주의**: 다른 작품(예: 만차 AUC 0.934)과는 만차 정의·데이터·기간이 달라 직접 비교할 수 없다. 강수는 실측을 예보 대신 써서 실제 운영보다 유리하다.",
    "",
    `## 2. 총 출차량·피크 시각(사전 정보만, 행사 표본 홀드아웃 ${exitRes.n}건)`,
    "",
    `- 3시간 총 출차량 T 오차: P(좌석·주말·동시·비 선형) ${exitRes.errT.P} · 평균 ${exitRes.errT.mean} · 기존 ${exitRes.errT.prior}`,
    ...exitRes.tests.map((x) => `- P 대 ${x.base === "mean" ? "평균" : "기존"}: 차이 ${x.diff} [${x.lo}, ${x.hi}], p ${x.p}, p(Holm) ${x.pHolm} → ${S(x)}`),
    `- 피크 시각 오차(분): 그룹 곡선 ${exitRes.peakErrMin.group} · 평균 곡선 ${exitRes.peakErrMin.mean}; 차이 ${exitRes.peakTest.diff} [${exitRes.peakTest.lo}, ${exitRes.peakTest.hi}], p ${exitRes.peakTest.p}`,
    "",
  ];
  writeFileSync("docs/ops-validation.md", md.join("\n"));
  console.log(JSON.stringify({ cap: out.capacity, main: out.main, sens: out.sensitivity.map((s) => ({ thr: s.thr, chosen: s.chosen, holdout: s.holdout, t: s.brierTests })), neg: { h: neg.holdout, t: neg.brierTests }, pos: { h: pos.holdout, t: pos.brierTests }, exit: exitRes }, null, 1));
}
void main();
