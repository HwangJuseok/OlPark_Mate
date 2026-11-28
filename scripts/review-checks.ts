/**
 * 독립 검토(docs/review-log.md) 지적에 대한 사후 분석 — 홀드아웃을 이미 본 뒤의 계산이라 모두 "사후"로 표시한다.
 *  1) 종료 시각을 결과(출차 급증)가 아닌 KOPIS 예정 종료(시작 + 러닝타임)로 정렬하고 ±10·20·30분 이동
 *  2) 같은 연속 공연(연속 날짜)을 한 묶음으로 재표집하는 군집 부트스트랩
 *  3) 주 가설 5개(12개 검정) 전체 Holm 보정
 *  4) 입력 시점 프로파일(종료 0~120분 전, M2 형식) — 실패한 양성 대조 ① 진단
 *  5) 예측 구간 포함률의 이항 신뢰구간(Clopper–Pearson)
 * 사용: npx tsx scripts/review-checks.ts → data/processed/review-checks.json · docs/review-checks.md
 */
import { readFileSync, writeFileSync } from "node:fs";
import { B, SEED, buildRows, errT, fit, holm, mean, pct, r1, r3, rng, scheduledEndBin, type R } from "./_nowcast-core";

const CMD = "`npx tsx scripts/review-checks.ts`";
const J = (f: string) => JSON.parse(readFileSync(f, "utf8"));

/** 연속 날짜(하루 간격 이내)를 한 묶음으로 */
function runsOf(dates: string[]) {
  const s = [...dates].sort();
  const id = new Map<string, number>();
  let k = 0;
  s.forEach((d, i) => {
    if (i && (Date.parse(d) - Date.parse(s[i - 1])) / 86400e3 > 1) k++;
    id.set(d, k);
  });
  return id;
}
/** 군집 부트스트랩: d[i] 를 군집 단위로 재표집 */
function clusterBoot(d: number[], cl: number[]) {
  const ids = [...new Set(cl)];
  const by = new Map(ids.map((c) => [c, d.filter((_, i) => cl[i] === c)]));
  const r = rng(SEED);
  const ms: number[] = [];
  for (let it = 0; it < B; it++) {
    let s = 0, n = 0;
    for (let j = 0; j < ids.length; j++) {
      const g = by.get(ids[Math.floor(r() * ids.length)])!;
      for (const v of g) s += v;
      n += g.length;
    }
    ms.push(s / n);
  }
  const le = ms.filter((x) => x <= 0).length / B, ge = ms.filter((x) => x >= 0).length / B;
  return { diff: mean(d), lo: pct(ms, 0.025), hi: pct(ms, 0.975), p: Math.min(1, 2 * Math.min(le, ge)), clusters: ids.length };
}
const fmtP = (p: number) => (p === 0 ? `< ${1 / B}` : `${r3(p)}`);

/** Clopper–Pearson 95% */
function cp(x: number, n: number) {
  const cdf = (k: number, p: number) => {
    let s = 0, c = 1;
    for (let i = 0; i <= k; i++) {
      if (i) c = (c * (n - i + 1)) / i;
      s += c * p ** i * (1 - p) ** (n - i);
    }
    return s;
  };
  const bis = (f: (p: number) => number) => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 60; i++) {
      const m = (lo + hi) / 2;
      if (f(m) > 0) lo = m;
      else hi = m;
    }
    return (lo + hi) / 2;
  };
  const lower = x === 0 ? 0 : bis((p) => 1 - cdf(x - 1, p) - 0.025 < 0 ? 1 : -1);
  const upper = x === n ? 1 : bis((p) => (cdf(x, p) - 0.025 > 0 ? 1 : -1));
  return [r3(lower), r3(upper)];
}

function evalSet(train: R[], test: R[]) {
  const F = fit(train);
  const e = (k: string) => test.map((s) => errT(F.models[k](s, s.X), s));
  const cl = (() => {
    const id = runsOf(test.map((s) => s.date));
    return test.map((s) => id.get(s.date)!);
  })();
  const eM2 = e("M2"), eMean = e("mean"), ePrior = e("prior");
  return {
    n: test.length,
    errT: { M2: r1(mean(eM2)), mean: r1(mean(eMean)), prior: r1(mean(ePrior)) },
    wins: eM2.filter((v, i) => v < eMean[i]).length,
    vsMean: clusterBoot(eMean.map((v, i) => v - eM2[i]), cl),
    vsPrior: clusterBoot(ePrior.map((v, i) => v - eM2[i]), cl),
  };
}
const fx = (b: ReturnType<typeof clusterBoot>) => ({ diff: r1(b.diff), lo: r1(b.lo), hi: r1(b.hi), p: r3(b.p), clusters: b.clusters });

async function main() {
  const NV = J("data/processed/nowcast-validation.json");
  const EV = J("data/processed/exit-validation.json");
  const OV = J("data/processed/ops-validation.json");
  const RB = J("data/processed/robustness.json");

  // 2) 원 분석(급증 정렬)의 군집 부트스트랩
  const base = await buildRows("train");
  const orig = evalSet(base.train, base.test);

  // 1) 예정 종료 정렬 + 이동
  const ex = J("data/processed/exit-samples.json") as { samples: { date: string; endBin: number }[] };
  const sched = new Map<string, number>();
  for (const s of ex.samples) {
    const b = scheduledEndBin(s.date);
    if (b != null) sched.set(s.date, b);
  }
  const gapMin = ex.samples.filter((s) => sched.has(s.date)).map((s) => (s.endBin - sched.get(s.date)!) * 10);
  const shifts = [-3, -2, -1, 0, 1, 2, 3];
  const schedRes: { shiftMin: number; train: number; holdout: number; r: ReturnType<typeof evalSet> }[] = [];
  for (const sh of shifts) {
    const R2 = await buildRows("train", { endOverride: sched, shift: sh, only: true });
    schedRes.push({ shiftMin: sh * 10, train: R2.train.length, holdout: R2.test.length, r: evalSet(R2.train, R2.test) });
  }

  // 3) 주 가설 5개 전체 Holm(원 계획의 각 주 지표 검정 원 p 값 12개)
  const fam: [string, number][] = [
    ...EV.tests.mae.map((t: { base: string; p: number }) => [`출차 곡선 MAE 대 ${t.base}`, t.p] as [string, number]),
    ...NV.holdout.primary.map((t: { base: string; p: number }) => [`나우캐스트 T 대 ${t.base}`, t.p] as [string, number]),
    ...OV.main.brierTests.map((t: { base: string; p: number }) => [`만차 Brier 대 ${t.base}`, t.p] as [string, number]),
    ...OV.exit.tests.map((t: { base: string; p: number }) => [`사전 총 출차량 대 ${t.base}`, t.p] as [string, number]),
    ...RB.tour.tests.map((t: { base: string; p: number }) => [`투어 첫날 대 ${t.base}`, t.p] as [string, number]),
  ];
  const adj = holm(fam.map(([, p]) => p));
  const pooled = fam.map(([n, p], i) => ({ test: n, p: r3(p), pHolmAll: r3(adj[i]) }));

  // 4) 입력 시점 프로파일(급증 정렬, M2 형식: X 자리만 e−k 의 초과 재차)
  const prof: { leadMin: number; holdM2: number; cvLike: number }[] = [];
  for (const k of [0, 2, 4, 6, 8, 10, 12]) {
    const R3 = await buildRows("train", { lead: k });
    const F = fit(R3.train);
    prof.push({ leadMin: k * 10, holdM2: r1(mean(R3.test.map((s) => errT(F.models.M2(s, s.X), s)))), cvLike: r1(mean(R3.train.map((s) => errT(F.models.M2(s, s.X), s)))) });
  }

  // 5) 구간 포함률 이항 CI
  const n = RB.intervals.n;
  const x80 = Math.round(RB.intervals.M2.pi80 * n), x90 = Math.round(RB.intervals.M2.pi90 * n);
  const cover = { pi80: { x: x80, n, ci: cp(x80, n) }, pi90: { x: x90, n, ci: cp(x90, n) } };
  const cvGain = r1((1 - NV.cv.errT.M2 / NV.cv.errT.mean) * 100);

  const s0 = schedRes.find((x) => x.shiftMin === 0)!;
  const out = { generatedAt: new Date().toISOString(), command: CMD, posthoc: true, orig: { ...orig, vsMean: fx(orig.vsMean), vsPrior: fx(orig.vsPrior) }, sched: schedRes.map((x) => ({ shiftMin: x.shiftMin, train: x.train, holdout: x.holdout, ...x.r, vsMean: fx(x.r.vsMean), vsPrior: fx(x.r.vsPrior) })), surgeMinusSched: { n: gapMin.length, median: pct(gapMin, 0.5), p10: pct(gapMin, 0.1), p90: pct(gapMin, 0.9) }, pooled, profile: prof, cover, cvGainPct: cvGain };
  writeFileSync("data/processed/review-checks.json", JSON.stringify(out, null, 1) + "\n");

  const md = [
    "# 검토 지적에 대한 사후 분석",
    "",
    `모든 수치는 ${CMD} 출력이다(${out.generatedAt}). **홀드아웃을 이미 본 뒤의 계산이므로 모두 사후(post-hoc) 결과다.** 사전 고정 계획의 결과를 대신하지 않고, 그 결과를 얼마나 믿을 수 있는지 보여 준다. 대응 기록은 [review-log.md](review-log.md)에 있다.`,
    "",
    "## 1. 연속 공연을 한 묶음으로 본 군집 부트스트랩(원 분석, 급증 정렬)",
    "",
    `- 홀드아웃 ${orig.n}건이 연속 날짜 **${out.orig.vsMean.clusters}묶음**이다. M2가 평균보다 나은 행사는 ${orig.n}건 중 ${orig.wins}건이다.`,
    `- M2 대 평균: 차이 ${out.orig.vsMean.diff} [${out.orig.vsMean.lo}, ${out.orig.vsMean.hi}], p ${fmtP(out.orig.vsMean.p)}(보정 전) — 행사 단위 부트스트랩 p ${NV.holdout.primary.find((x: { base: string }) => x.base === "mean").p}보다 약하다.`,
    `- M2 대 기존: 차이 ${out.orig.vsPrior.diff} [${out.orig.vsPrior.lo}, ${out.orig.vsPrior.hi}], p ${fmtP(out.orig.vsPrior.p)}.`,
    `- 학습 기간 교차검증(60건)에서 M2의 개선은 평균 대비 ${cvGain}%뿐이다(${NV.cv.errT.M2} 대 ${NV.cv.errT.mean}).`,
    "",
    "## 2. 종료 시각을 KOPIS 예정 종료(시작 + 러닝타임)로 맞춤",
    "",
    `급증 판정 종료 − 예정 종료: 중앙값 ${out.surgeMinusSched.median}분(10~90분위 ${out.surgeMinusSched.p10}~${out.surgeMinusSched.p90}분, ${out.surgeMinusSched.n}건). 모델도 예정 종료 기준으로 학습 표본에서 다시 맞췄다(예정 종료를 알 수 있는 행사만).`,
    "",
    "| 예정 종료 이동 | 학습/홀드아웃 | T 오차 M2 / 평균 / 기존 | M2 대 평균(군집) 차이 [95% CI], p | M2 대 기존(군집) |",
    "|---|---|---|---|---|",
    ...out.sched.map((x) => `| ${x.shiftMin > 0 ? "+" : ""}${x.shiftMin}분 | ${x.train}/${x.holdout} | ${x.errT.M2} / ${x.errT.mean} / ${x.errT.prior} | ${x.vsMean.diff} [${x.vsMean.lo}, ${x.vsMean.hi}], ${fmtP(x.vsMean.p)} | ${x.vsPrior.diff} [${x.vsPrior.lo}, ${x.vsPrior.hi}], ${fmtP(x.vsPrior.p)} |`),
    "",
    `예정 종료(이동 0분) 기준 결과: M2 ${s0.r.errT.M2} 대 평균 ${s0.r.errT.mean}. 다만 KOPIS로 예정 종료를 알 수 있는 홀드아웃은 ${s0.holdout}건(${s0.r.vsMean.clusters}묶음)뿐이다. 묶음이 ${s0.r.vsMean.clusters}개면 모든 묶음이 같은 방향일 때 부트스트랩 p가 0이 되므로 **p 값은 믿을 수 없다**. 서술로만 본다: M2가 평균보다 나은 행사는 ${s0.r.wins}/${s0.holdout}건이다.`,
    "",
    "## 3. 주 가설 5개 전체에 Holm 보정(12개 검정)",
    "",
    "| 검정 | 원 p | 전체 Holm p |",
    "|---|---|---|",
    ...pooled.map((x) => `| ${x.test} | ${fmtP(x.p)} | ${fmtP(x.pHolmAll)} |`),
    "",
    "## 4. 입력 시점 프로파일(급증 정렬, M2 형식) — 양성 대조 ① 진단",
    "",
    "| 입력 = 종료 몇 분 전 초과 재차 | 홀드아웃 T 오차 | 학습 적합 오차(표본 안) |",
    "|---|---|---|",
    ...prof.map((x) => `| ${x.leadMin}분 전 | ${x.holdM2} | ${x.cvLike} |`),
    "",
    "## 5. 예측 구간 포함률의 이항 95% CI",
    "",
    `- 80% 구간: ${cover.pi80.x}/${cover.pi80.n}, Clopper–Pearson [${cover.pi80.ci.join(", ")}]`,
    `- 90% 구간: ${cover.pi90.x}/${cover.pi90.n}, [${cover.pi90.ci.join(", ")}]`,
    "",
  ];
  writeFileSync("docs/review-checks.md", md.join("\n"));
  console.log(JSON.stringify({ orig: out.orig, sched: out.sched.map((x) => [x.shiftMin, x.train, x.holdout, x.errT, x.vsMean, x.wins]), gap: out.surgeMinusSched, pooled, prof, cover, cvGain }, null, 1));
}
void main();
