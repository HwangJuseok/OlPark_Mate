/**
 * 모델 검증 종합 문서 — 각 검증 스크립트의 JSON 출력만 읽어 docs/model-validation.md 를 만든다(수치를 손으로 적지 않는다).
 * 사용: npx tsx scripts/build-validation-summary.ts   (npm run validate:all 의 마지막 단계)
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const J = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const EV = J("data/processed/exit-validation.json");
const NV = J("data/processed/nowcast-validation.json");
const OV = J("data/processed/ops-validation.json");
const RB = J("data/processed/robustness.json");
const LIVE = existsSync("data/live-scoring/2026-11-29.result.json") ? J("data/live-scoring/2026-11-29.result.json") : null;
const hashes = readFileSync("docs/analysis-plan/HASHES.md", "utf8").split("\n").filter((l) => l.startsWith("| ") && !l.startsWith("| 파일") && !l.startsWith("|---"));

const sig = (p: number) => (p < 0.01 ? "유의(0.01)" : p < 0.05 ? "유의(0.05, 0.01에서는 아님)" : "유의하지 않음");
const nvMean = NV.holdout.primary.find((x: { base: string }) => x.base === "mean");
const nvPrior = NV.holdout.primary.find((x: { base: string }) => x.base === "prior");
const pctDrop = Math.round((1 - NV.holdout.errT[NV.cv.chosen] / NV.holdout.errT.mean) * 100);
const evMean = EV.tests.mae.find((x: { base: string }) => x.base === "mean");
const m = OV.main;
const fullBase = m.brierTests.find((x: { base: string }) => x.base === "base");
const sensOk = RB.sensitivity.every((r: { p: number; diff: number }) => r.p < 0.05 && r.diff > 0);
const checksOk = RB.checks.filter((c: { ok: boolean }) => c.ok).length;

const md = [
  "# 모델 검증 종합",
  "",
  "이 문서는 `npx tsx scripts/build-validation-summary.ts`가 각 검증 스크립트의 출력(JSON)으로 만든다. 모든 수치 옆에 그 수치를 만든 스크립트를 적었다. 전체 재생성은 `npm run validate:all`로 한다(원본 `data/raw/inout2025.csv` 필요).",
  "",
  "## 결론 (3줄)",
  "",
  `1. **사전 정보만 쓰는 모델은 단순한 방법을 이기지 못했다.** 출차 곡선 10분 MAE는 ${EV.methods.chosen.mae} 대 평균 ${EV.methods.mean.mae}(95% CI [${evMean.lo.toFixed(1)}, ${evMean.hi.toFixed(1)}], ${sig(evMean.pHolm)})다. 총 출차량, 피크 시각, 만차 확률(Brier ${m.holdout[m.chosen].brier} 대 ${m.holdout.base.brier}, ${sig(fullBase.pHolm)})도 모두 유의하지 않다.`,
  `2. **공연 중 실시간 재차를 넣은 나우캐스트(${NV.cv.chosen})는 평균보다 나았다.** 종료 후 3시간 총 출차량 오차가 ${NV.holdout.errT.mean}에서 ${NV.holdout.errT[NV.cv.chosen]}로 ${pctDrop}% 줄었다(차이 ${nvMean.diff}, 95% CI [${nvMean.lo}, ${nvMean.hi}], p(Holm) ${nvMean.pHolm} → ${sig(nvMean.pHolm)}).`,
  `   - 평소값 정의·블록 단위를 바꾼 민감도 ${RB.sensitivity.length}조합에서 ${sensOk ? "모두 유지" : "일부 뒤집힘"}됐다. 누출 점검은 ${checksOk}/${RB.checks.length} 통과다.`,
  `   - 보조 지표인 10분 MAE는 ${sig(NV.holdout.secondary.find((x: { base: string }) => x.base === "mean").pHolm)}이다.`,
  LIVE
    ? `3. **실전 채점(2026-11-29, 단일 공연일·두 공연 합산)**: ${LIVE.headline}`
    : "3. **실전 채점(2026-11-29)**: 공연 뒤 고정 규칙으로 채점한다([live-scoring/2026-11-29-nowcast.md](live-scoring/2026-11-29-nowcast.md)). 단일 공연일이라 일반화 근거로 쓰지 않는다.",
  "",
  "## 1. 계획 (계산 전 커밋)",
  "",
  "| 파일 | sha256 | 고정 시각 |",
  "|---|---|---|",
  ...hashes,
  "",
  "계획을 바꾼 경우에는 원문을 고치지 않고 각 계획 문서의 \"계획 변경 기록\"에 덧붙였다. 나우캐스트 변경 1은 학습 기간에 비행사 일요일이 0일이어서 평소값을 대체한 것이다.",
  "",
  "## 2. 결과",
  "",
  `### 2.1 출차 곡선(사전 모델) — \`scripts/validate-exit-model.ts\` → [exit-curve-validation.md](exit-curve-validation.md)`,
  "",
  "| 방법 | 10분 MAE | 90% 완료 오차(분) | 피크 적중 |",
  "|---|---|---|---|",
  ...Object.values(EV.methods as Record<string, { label: string; mae: number; clearErrMin?: number; peakHitRate?: number }>).map((x) => `| ${x.label} | ${x.mae} | ${x.clearErrMin ?? "-"} | ${x.peakHitRate != null ? Math.round(x.peakHitRate * 100) + "%" : "-"} |`),
  "",
  ...EV.tests.mae.map((t: { base: string; diff: number; lo: number; hi: number; pHolm: number }) => `- 채택 대 ${t.base}: 차이 ${t.diff.toFixed(1)} [${t.lo.toFixed(1)}, ${t.hi.toFixed(1)}], p(Holm) ${t.pHolm} → ${sig(t.pHolm)}`),
  "",
  `### 2.2 나우캐스트 — \`scripts/validate-nowcast.ts\` → [nowcast-validation.md](nowcast-validation.md)`,
  "",
  `홀드아웃 ${NV.n.holdout}건, 실제 T 평균 ${NV.holdout.meanT}. 교차검증으로 채택한 모델은 ${NV.cv.chosen}다.`,
  "",
  "| 모델 | 교차검증 T 오차 | 홀드아웃 T 오차 | 홀드아웃 10분 MAE |",
  "|---|---|---|---|",
  ...Object.keys(NV.holdout.errT).map((k) => `| ${k}${k === NV.cv.chosen ? " (채택)" : ""} | ${NV.cv.errT[k]} | ${NV.holdout.errT[k]} | ${NV.holdout.mae[k]} |`),
  "",
  ...NV.holdout.primary.map((t: { base: string; diff: number; lo: number; hi: number; p: number; pHolm: number }) => `- T 오차, ${NV.cv.chosen} 대 ${t.base}: 차이 ${t.diff} [${t.lo}, ${t.hi}], p ${t.p}, p(Holm) ${t.pHolm} → ${sig(t.pHolm)}`),
  `- 기존 모델(그룹 중앙값) 대비 개선은 ${nvPrior.diff}대 [${nvPrior.lo}, ${nvPrior.hi}]다.`,
  `- 2025 동시 공연일(${NV.concurrent.n}건) T 오차: ${Object.entries(NV.concurrent.errT).map(([k, v]) => `${k} ${v}`).join(" · ")}`,
  "",
  `### 2.3 만차 확률·총 출차량·피크(사전 정보) — \`scripts/validate-ops.ts\` → [ops-validation.md](ops-validation.md)`,
  "",
  `- 만차 = 그날 최대 재차 ≥ 용량 ${OV.capacity}대 × 69%. 학습 ${m.n.train}일, 홀드아웃 ${m.n.holdout}일(만차 ${m.n.fullHoldout}일).`,
  `- 채택 ${m.chosen}: 홀드아웃 Brier ${m.holdout[m.chosen].brier} · AUC ${m.holdout[m.chosen].auc}. 기준0(행사일 평균 만차율)은 Brier ${m.holdout.base.brier} · AUC ${m.holdout.base.auc}, 단순 규칙은 Brier ${m.holdout.rule.brier} · AUC ${m.holdout.rule.auc}다.`,
  ...m.brierTests.map((t: { base: string; diff: number; lo: number; hi: number; pHolm: number }) => `  - Brier 대 ${t.base}: 차이 ${t.diff} [${t.lo}, ${t.hi}], p(Holm) ${t.pHolm} → ${sig(t.pHolm)}`),
  `- 총 출차량(사전 정보 선형 P) T 오차 ${OV.exit.errT.P}, 평균 ${OV.exit.errT.mean} → ${sig(OV.exit.tests[0].pHolm)}. 피크 시각 오차는 그룹 ${OV.exit.peakErrMin.group}분, 평균 ${OV.exit.peakErrMin.mean}분이다.`,
  "- 다른 작품의 AUC·Brier와는 만차 정의·데이터·기간이 달라 직접 비교할 수 없다.",
  "",
  `### 2.4 같은 투어 첫날 재사용 — \`scripts/robustness.ts\` → [tour-day1.md](tour-day1.md)`,
  "",
  `${RB.tour.n}건${RB.tour.exploratory ? "(탐색적)" : ""}. T 오차는 첫날 재사용 ${RB.tour.errT.D1}, 기존 ${RB.tour.errT.prior}, M2 ${RB.tour.errT.M2}이다. 첫날 재사용이 더 나쁘고, 차이는 유의하지 않다(p(Holm) ${RB.tour.tests.map((t: { pHolm: number }) => t.pHolm).join(", ")}).`,
  "",
  `## 3. 대조 실험 — [leakage-check.md](leakage-check.md)`,
  "",
  `- 나우캐스트 음성(입력 섞기): 평균 대비 차이 ${NV.controls.negative.vsMean.diff} [${NV.controls.negative.vsMean.lo}, ${NV.controls.negative.vsMean.hi}] → 나아지지 않음(통과).`,
  `- 나우캐스트 양성 ①(원 계획, 종료 시각 초과 재차): 차이 ${NV.controls.positive.vsMean.diff} [${NV.controls.positive.vsMean.lo}, ${NV.controls.positive.vsMean.hi}] → **실패**. 이 결과도 그대로 공개한다.`,
  `- 나우캐스트 양성 ②(정답 + 잡음, 추가 계획): 차이 ${RB.positiveNowcast.vsMean.diff} [${RB.positiveNowcast.vsMean.lo}, ${RB.positiveNowcast.vsMean.hi}], p ${RB.positiveNowcast.vsMean.p} → 통과(검증 절차에 차이를 잡을 힘이 있음).`,
  `- 만차 음성: Brier ${OV.controls.negative.holdout[OV.controls.negative.chosen].brier}(기준0 ${OV.controls.negative.holdout.base.brier}) → 나아지지 않음. 만차 양성: Brier ${OV.controls.positive.holdout[OV.controls.positive.chosen].brier}, AUC ${OV.controls.positive.holdout[OV.controls.positive.chosen].auc} → 통과.`,
  `- 누출 점검 ${checksOk}/${RB.checks.length} 통과: ${RB.checks.map((c: { item: string; ok: boolean }) => `${c.ok ? "✓" : "✗"} ${c.item}`).join(" · ")}`,
  "",
  "## 4. 민감도 (보정 없음)",
  "",
  "| 평소값 | 블록 | 채택 | 홀드아웃 T 오차(채택/평균) | 차이 [95% CI] | p |",
  "|---|---|---|---|---|---|",
  ...RB.sensitivity.map((r: { typical: string; block: string; chosen: string; holdM2orChosen: number; holdMean: number; diff: number; lo: number; hi: number; p: number }) => `| ${r.typical} | ${r.block} | ${r.chosen} | ${r.holdM2orChosen} / ${r.holdMean} | ${r.diff} [${r.lo}, ${r.hi}] | ${r.p} |`),
  "",
  `만차 기준 65/69/73%에서 채택 모델과 기준0의 Brier 차이: ${[OV.sensitivity[0], m, OV.sensitivity[1]].map((r: { thr: number; brierTests: { base: string; diff: number; p: number }[] }) => `${Math.round(r.thr * 100)}% ${r.brierTests.find((x) => x.base === "base")!.diff}(p ${r.brierTests.find((x) => x.base === "base")!.p})`).join(" · ")} → 모두 유의하지 않음(결론 유지).`,
  "",
  `예측 구간(홀드아웃 ${RB.intervals.n}건): M2의 80%·90% 구간은 실제로 ${RB.intervals.M2.pi80}·${RB.intervals.M2.pi90}를 담았다. 기존 그룹 분위 구간은 ${RB.intervals.prior.pi80}·${RB.intervals.prior.pi90}를 담아 좁게 잡힌다.`,
  "",
  "## 5. 한계",
  "",
  `- 홀드아웃은 행사 ${NV.n.holdout}건과 하루 단위 ${m.n.holdout}일이다. 0.05 유의는 0.01 기준을 넘지 못했다. "유의하지 않음"은 "같다"가 아니라 "구분할 만큼 표본이 없다"는 뜻이다.`,
  "- 실시간 API `parking_sum`(세 구역)과 2025 원본으로 재구성한 세 구역 재차가 같은 수준인지는 겹치는 기간이 없어 확인하지 못했다.",
  "  - 연계 데이터(전체 입구)는 원본과 같은 값으로 확인했다([data-coverage.md](data-coverage.md)).",
  "- 학습 기간에 공연 없는 일요일이 없어 일요일 평소값을 전체 요일 중앙값으로 대신했다(계획 변경 1).",
  "- 만차 모델의 강수는 실측을 예보 대신 썼다(실제 운영보다 유리).",
  "- 나우캐스트는 공연 시작 +30분 이후에만 쓸 수 있다. 그 전에는 사전 모델(평균과 같은 수준)이다.",
  "",
];
writeFileSync("docs/model-validation.md", md.join("\n"));
console.log("→ docs/model-validation.md");
