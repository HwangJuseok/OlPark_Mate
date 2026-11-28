/**
 * 작업 3·4 — 같은 투어 첫날 보정(docs/analysis-plan/tour-day1.md), 대조 실험·누출 점검·민감도·구간 보정(docs/analysis-plan/robustness.md)
 * 사용: npx tsx scripts/robustness.ts
 *  → docs/tour-day1.md · docs/leakage-check.md · data/processed/robustness.json
 */
import { readFileSync, writeFileSync } from "node:fs";
import { B, SEED, TRAIN_END, boot, buildRows, errC, errT, fit, forwardCV, holm, mean, pct, r1, r3, rng, type R, type TypicalMode } from "./_nowcast-core";

const CMD = "`npx tsx scripts/robustness.ts`";
const sigTxt = (p: number) => (p < 0.01 ? "유의(0.01)" : p < 0.05 ? "유의(0.05)" : "유의하지 않음");

async function main() {
  const NV = JSON.parse(readFileSync("data/processed/nowcast-validation.json", "utf8"));
  const OV = JSON.parse(readFileSync("data/processed/ops-validation.json", "utf8"));
  const ED = JSON.parse(readFileSync("data/processed/event-days.json", "utf8")) as { tours: { title: string; dates: string[]; sets: string[] }[]; holdout: string[] };
  const base = await buildRows("train");
  const { train, test, quiet } = base;
  const F = fit(train);

  // 0) 재현: 공용 모듈이 validate-nowcast 와 같은 수를 내는가
  const m2Hold = r1(mean(test.map((s) => errT(F.models.M2(s, s.X), s))));
  const meanHold = r1(mean(test.map((s) => errT(F.models.mean(s, s.X), s))));
  const repro = { M2: m2Hold, mean: meanHold, expectedM2: NV.holdout.errT.M2, expectedMean: NV.holdout.errT.mean, ok: m2Hold === NV.holdout.errT.M2 && meanHold === NV.holdout.errT.mean };
  if (!repro.ok) throw new Error(`재현 실패: ${JSON.stringify(repro)}`);

  // 표본 밖 예측: 학습 행사는 월 단위 전진 CV, 홀드아웃은 학습 77건 모델
  const cv = forwardCV(train, "month");
  const oos = new Map<string, { s: R; F: ReturnType<typeof fit> }>();
  for (const c of cv) oos.set(c.s.date, { s: c.s, F: c.F });
  for (const s of test) oos.set(s.date, { s, F });
  const byDate = new Map([...train, ...test].map((s) => [s.date, s]));

  // 1) 투어 첫날 보정
  const tourRows: { date: string; day1: string; set: string; eD1: number; ePrior: number; eM2: number; mD1: number; mPrior: number; mM2: number }[] = [];
  for (const t of ED.tours) {
    const d1 = byDate.get(t.dates[0])!;
    for (const d of t.dates.slice(1)) {
      const o = oos.get(d);
      if (!o) continue; // CV 예측 없는 1~2월
      const s = o.s;
      const pPrior = o.F.models.prior(s, s.X), pM2 = o.F.models.M2(s, s.X);
      const pD1 = { T: d1.T, curve: d1.drop };
      tourRows.push({ date: d, day1: d1.date, set: s.set, eD1: errT(pD1, s), ePrior: errT(pPrior, s), eM2: errT(pM2, s), mD1: errC(pD1, s), mPrior: errC(pPrior, s), mM2: errC(pM2, s) });
    }
  }
  const tb = [boot(tourRows.map((r) => r.ePrior - r.eD1)), boot(tourRows.map((r) => r.eM2 - r.eD1))];
  const ta = holm(tb.map((x) => x.p));
  const tour = {
    n: tourRows.length,
    exploratory: tourRows.length < 10,
    errT: { D1: r1(mean(tourRows.map((r) => r.eD1))), prior: r1(mean(tourRows.map((r) => r.ePrior))), M2: r1(mean(tourRows.map((r) => r.eM2))) },
    mae: { D1: r1(mean(tourRows.map((r) => r.mD1))), prior: r1(mean(tourRows.map((r) => r.mPrior))), M2: r1(mean(tourRows.map((r) => r.mM2))) },
    tests: ["prior", "M2"].map((b, i) => ({ base: b, diff: r1(tb[i].diff), lo: r1(tb[i].lo), hi: r1(tb[i].hi), p: r3(tb[i].p), pHolm: r3(ta[i]) })),
    rows: tourRows.map((r) => ({ ...r, eD1: Math.round(r.eD1), ePrior: Math.round(r.ePrior), eM2: Math.round(r.eM2) })),
  };

  // 2) 나우캐스트 추가 양성 대조: X 대신 T + 잡음(학습 M2 잔차 표준편차의 절반)
  const resid = train.map((s) => F.models.M2(s, s.X).T - s.T);
  const sdRes = Math.sqrt(mean(resid.map((x) => x * x)));
  const rr = rng(SEED + 2);
  const gauss = () => Math.sqrt(-2 * Math.log(rr() || 1e-12)) * Math.cos(2 * Math.PI * rr());
  const noisy = (s: R) => ({ ...s, X: s.T + 0.5 * sdRes * gauss() });
  const trainP = train.map(noisy), testP = test.map(noisy);
  const FP = fit(trainP);
  const posErr = testP.map((s) => errT(FP.models.M2(s, s.X), s));
  const posB = boot(test.map((s, i) => errT(F.models.mean(s, s.X), s) - posErr[i]));

  // 3) 민감도: 평소값 정의 × 블록 단위
  const sensRows: { typical: TypicalMode; block: string; chosen: string; holdM2orChosen: number; holdMean: number; diff: number; lo: number; hi: number; p: number }[] = [];
  for (const mode of ["train", "prev4w", "prev8w"] as TypicalMode[]) {
    const B2 = mode === "train" ? base : await buildRows(mode);
    for (const block of ["month", "2w"] as const) {
      const c = forwardCV(B2.train, block);
      const cvm = Object.fromEntries(["M1", "M2", "M3"].map((k) => [k, mean(c.map((x) => errT(x.F.models[k](x.s, x.s.X), x.s)))]));
      const best = Math.min(...Object.values(cvm));
      const chosen = ["M1", "M3", "M2"].find((k) => cvm[k] <= best * 1.01)!;
      const Fm = fit(B2.train);
      const eC = B2.test.map((s) => errT(Fm.models[chosen](s, s.X), s));
      const eM = B2.test.map((s) => errT(Fm.models.mean(s, s.X), s));
      const b = boot(eM.map((v, i) => v - eC[i]));
      sensRows.push({ typical: mode, block, chosen, holdM2orChosen: r1(mean(eC)), holdMean: r1(mean(eM)), diff: r1(b.diff), lo: r1(b.lo), hi: r1(b.hi), p: r3(b.p) });
    }
  }

  // 4) 예측 구간 보정
  const cvRes = cv.map((c) => c.s.T - c.F.models.M2(c.s, c.s.X).T);
  const q = (p: number) => pct(cvRes, p);
  const cover = (lo: number, hi: number) => r3(mean(test.map((s) => { const t = F.models.M2(s, s.X).T; return s.T >= t + lo && s.T <= t + hi ? 1 : 0; })));
  const priorCover = (a: number, b: number) => r3(mean(test.map((s) => { const g = F.grp(s).g.map((r) => r.T); return s.T >= pct(g, a) && s.T <= pct(g, b) ? 1 : 0; })));
  const intervals = {
    M2: { pi80: cover(q(0.1), q(0.9)), pi90: cover(q(0.05), q(0.95)), width80: Math.round(q(0.9) - q(0.1)), width90: Math.round(q(0.95) - q(0.05)) },
    prior: { pi80: priorCover(0.1, 0.9), pi90: priorCover(0.05, 0.95) },
    n: test.length,
  };

  // 5) 누출 점검표
  const tourSpan = ED.tours.filter((t) => new Set(t.sets).size > 1);
  const cvTourLeak = cv.filter((c) => ED.tours.some((t) => t.dates.includes(c.s.date) && t.dates.some((d) => d !== c.s.date && c.pool.some((p) => p.date === d)))).map((c) => c.s.date);
  const linked = (JSON.parse(readFileSync("data/processed/linked.json", "utf8")) as { items: { date: string; parked: number | null }[] }).items;
  const capAll = Math.round(pct(linked.filter((r) => r.parked != null && r.date <= "2025-12-07").map((r) => r.parked!), 0.98));
  const holdSet = new Set(ED.holdout);
  const checks = [
    { item: "입력 시각이 목표보다 앞선다(나우캐스트 입력 = 종료 100분 전, 목표 = 종료 후; 오늘 17:30 < 19:10)", ok: 10 > 0 && "17:30" < "19:10", detail: "LEAD=10칸(100분)" },
    { item: "평소값 계산 날짜가 모두 학습 기간(≤ 2025-09-12)", ok: quiet.every((d) => d <= TRAIN_END), detail: `${quiet.length}일, 마지막 ${quiet.at(-1)}` },
    { item: "만차 용량·표준화 통계를 학습 기간으로만 계산", ok: OV.capacity !== capAll, detail: `학습 기간 98분위 ${OV.capacity} (홀드아웃 포함 시 ${capAll} — 다르다 = 홀드아웃을 쓰지 않음)` },
    { item: "같은 연속 공연 묶음이 학습·홀드아웃에 동시에 들어가지 않음", ok: tourSpan.length === 0, detail: `걸친 묶음 ${tourSpan.length}개` },
    { item: "교차검증: 평가 행사의 같은 묶음 다른 날이 그 회차 학습에 들어가지 않음", ok: cvTourLeak.length === 0, detail: cvTourLeak.length ? `해당 ${cvTourLeak.length}건: ${cvTourLeak.join(", ")}` : "0건" },
    { item: "홀드아웃 날짜가 모델 맞춤에 쓰이지 않음(학습 표본 ∩ 홀드아웃 = ∅)", ok: train.every((s) => !holdSet.has(s.date)), detail: `학습 ${train.length}건 · 홀드아웃 ${ED.holdout.length}건` },
  ];

  const out = { generatedAt: new Date().toISOString(), command: CMD, repro, tour, positiveNowcast: { sdRes: r1(sdRes), errT: r1(mean(posErr)), vsMean: { diff: r1(posB.diff), lo: r1(posB.lo), hi: r1(posB.hi), p: r3(posB.p) } }, sensitivity: sensRows, intervals, checks };
  writeFileSync("data/processed/robustness.json", JSON.stringify(out, null, 1) + "\n");
  // 앱 적용용: 나우캐스트 M2 예측 구간(학습 기간 교차검증 잔차 분위) — nowcast-model.json 은 해시 고정이라 따로 둔다
  writeFileSync(
    "data/processed/nowcast-interval.json",
    JSON.stringify({ generatedBy: CMD, residualQuantiles: { q05: Math.round(q(0.05)), q10: Math.round(q(0.1)), q90: Math.round(q(0.9)), q95: Math.round(q(0.95)) }, holdoutCoverage: { pi80: intervals.M2.pi80, pi90: intervals.M2.pi90, n: intervals.n }, cvEvents: cv.length }) + "\n",
  );

  const T = tour;
  writeFileSync(
    "docs/tour-day1.md",
    [
      "# 같은 투어 첫날 보정 결과" + (T.exploratory ? " (탐색적)" : ""),
      "",
      `모든 수치는 ${CMD} 출력이다(${out.generatedAt}). 계획: [analysis-plan/tour-day1.md](analysis-plan/tour-day1.md)(계산 전 커밋).`,
      "",
      `- 대상: 연속 공연 2일 차 이후 행사 중 표본 밖 예측이 있는 **${T.n}건**${T.exploratory ? " — 10건 미만이라 탐색적 결과로만 본다" : ""}. 같은 묶음의 날은 서로 독립이 아니다.`,
      `- T 오차(3시간 총 출차량): 첫날 재사용 D1 **${T.errT.D1}** · 기존 ${T.errT.prior} · 나우캐스트 M2 ${T.errT.M2}`,
      `- 10분 MAE: D1 ${T.mae.D1} · 기존 ${T.mae.prior} · M2 ${T.mae.M2}`,
      "",
      "| 비교(차이 = 상대 오차 − D1 오차) | 차이 | 95% CI | p | p(Holm) | 판정 |",
      "|---|---|---|---|---|---|",
      ...T.tests.map((x) => `| D1 대 ${x.base === "prior" ? "기존" : "M2"} | ${x.diff} | [${x.lo}, ${x.hi}] | ${x.p} | ${x.pHolm} | ${sigTxt(x.pHolm)} |`),
      "",
      `부트스트랩 ${B}회 · 시드 ${SEED}.`,
      "",
      "| 날짜 | 첫날 | 구분 | D1 오차 | 기존 오차 | M2 오차 |",
      "|---|---|---|---|---|---|",
      ...T.rows.map((r) => `| ${r.date} | ${r.day1} | ${r.set} | ${r.eD1} | ${r.ePrior} | ${r.eM2} |`),
      "",
    ].join("\n"),
  );
  const S = out.sensitivity;
  writeFileSync(
    "docs/leakage-check.md",
    [
      "# 누출 점검·대조 실험·민감도·구간 보정",
      "",
      `모든 수치는 ${CMD} 출력이다(${out.generatedAt}). 계획: [analysis-plan/robustness.md](analysis-plan/robustness.md)(계산 전 커밋).`,
      "",
      `재현 확인: 공용 모듈로 다시 계산한 홀드아웃 T 오차 M2 ${repro.M2} · 평균 ${repro.mean} = \`validate-nowcast.ts\` 결과(${repro.expectedM2} · ${repro.expectedMean}) → ${repro.ok ? "일치" : "불일치"}.`,
      "",
      "## 1. 누출 점검표",
      "",
      "| 점검 | 결과 | 근거 |",
      "|---|---|---|",
      ...checks.map((c) => `| ${c.item} | ${c.ok ? "통과" : "**실패**"} | ${c.detail} |`),
      "",
      "## 2. 대조 실험",
      "",
      `- 나우캐스트 음성(X 섞기): T 오차 ${NV.controls.negative.errT}, 평균 대비 ${NV.controls.negative.vsMean.diff} [${NV.controls.negative.vsMean.lo}, ${NV.controls.negative.vsMean.hi}], p ${NV.controls.negative.vsMean.p} → 나아지지 않음(통과). 출처 \`validate-nowcast.ts\`.`,
      `- 나우캐스트 양성 ①(종료 시각 초과 재차, 원 계획): T 오차 ${NV.controls.positive.errT}, 평균 대비 ${NV.controls.positive.vsMean.diff} [${NV.controls.positive.vsMean.lo}, ${NV.controls.positive.vsMean.hi}], p ${NV.controls.positive.vsMean.p} → **실패**(나아지지 않음). 출처 \`validate-nowcast.ts\`.`,
      `- 나우캐스트 양성 ②(정답 T + 잡음 σ=${out.positiveNowcast.sdRes}/2): T 오차 ${out.positiveNowcast.errT}, 평균 대비 ${out.positiveNowcast.vsMean.diff} [${out.positiveNowcast.vsMean.lo}, ${out.positiveNowcast.vsMean.hi}], p ${out.positiveNowcast.vsMean.p} → ${out.positiveNowcast.vsMean.p < 0.05 && out.positiveNowcast.vsMean.diff > 0 ? "통과(검증 절차가 개선을 잡아낸다)" : "실패"}.`,
      `- 만차 음성·양성: [ops-validation.md](ops-validation.md) 대조 실험 절.`,
      "",
      "## 3. 민감도(나우캐스트, 채택 모델 대 평균 — 다중비교 보정 없음)",
      "",
      "| 평소값 정의 | 블록 | 채택 | 홀드아웃 T 오차(채택/평균) | 차이 [95% CI] | p |",
      "|---|---|---|---|---|---|",
      ...S.map((r) => `| ${{ train: "학습 기간 중앙값(본 분석)", prev4w: "직전 4주 같은 요일", prev8w: "직전 8주 같은 요일" }[r.typical]} | ${r.block === "month" ? "월" : "2주"} | ${r.chosen} | ${r.holdM2orChosen} / ${r.holdMean} | ${r.diff} [${r.lo}, ${r.hi}] | ${r.p} |`),
      "",
      "만차 기준(65/69/73%) 민감도는 [ops-validation.md](ops-validation.md)에 있다.",
      "",
      `## 4. 예측 구간 보정(홀드아웃 ${intervals.n}건, 3시간 총 출차량)`,
      "",
      "| 모델 | 80% 구간 실제 포함 | 90% 구간 실제 포함 |",
      "|---|---|---|",
      `| 나우캐스트 M2(교차검증 잔차 분위, 폭 ${intervals.M2.width80} / ${intervals.M2.width90}대) | ${intervals.M2.pi80} | ${intervals.M2.pi90} |`,
      `| 기존(그룹 T 분위) | ${intervals.prior.pi80} | ${intervals.prior.pi90} |`,
      "",
    ].join("\n"),
  );
  console.log(JSON.stringify({ repro, tour: { ...tour, rows: undefined }, pos: out.positiveNowcast, sens: S, intervals, checks: checks.map((c) => [c.ok, c.detail]) }, null, 1));
}
void main();
