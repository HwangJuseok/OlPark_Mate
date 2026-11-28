/**
 * 수치 일관성 검사 — README·문서에 적은 핵심 수치가 검증 스크립트 출력(JSON)과 같은지 확인한다. 다르면 실패(CI).
 * 사용: npx tsx scripts/check-numbers.ts
 */
import { readFileSync } from "node:fs";

const J = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const EV = J("data/processed/exit-validation.json");
const NV = J("data/processed/nowcast-validation.json");
const OV = J("data/processed/ops-validation.json");
const RB = J("data/processed/robustness.json");
const RC = J("data/processed/review-checks.json");
const PC = J("data/processed/parking-calibration.json");
const CH = J("eval/chat/holdout/results-deployed.json") as { rows: { trap: boolean; correct: boolean; hasSource: boolean; toolOk: boolean; langOk: boolean; route?: string }[] };
const chNT = CH.rows.filter((r) => !r.trap);
const CE = J("eval/chat/results-deployed.json") as { rows: { trap: boolean; correct: boolean; hasSource: boolean; toolOk: boolean; langOk: boolean; route?: string }[] };
const ceNT = CE.rows.filter((r) => !r.trap);
const frac = (a: number, b: number) => `${a}/${b}`;
const DOC: Record<string, string> = {
  README: readFileSync("README.md", "utf8"),
  rules: readFileSync("docs/live-scoring/2026-11-29-nowcast.md", "utf8"),
};
const f1 = (x: number) => x.toFixed(1);
const nvMean = NV.holdout.primary.find((x: { base: string }) => x.base === "mean");
const ch = NV.cv.chosen as string;

/** [설명, 문서, 반드시 들어 있어야 할 문자열, 출처] */
const claims: [string, keyof typeof DOC, string, string][] = [
  ["출차 곡선 MAE 채택", "README", `${EV.methods.chosen.mae}`, "validate-exit-model"],
  ["출차 곡선 MAE 평균", "README", `${EV.methods.mean.mae}`, "validate-exit-model"],
  ["나우캐스트 홀드아웃 T 오차(채택)", "README", `${NV.holdout.errT[ch]}`, "validate-nowcast"],
  ["나우캐스트 홀드아웃 T 오차(평균)", "README", `${NV.holdout.errT.mean}`, "validate-nowcast"],
  ["나우캐스트 감소율", "README", `${Math.round((1 - NV.holdout.errT[ch] / NV.holdout.errT.mean) * 100)}%`, "validate-nowcast"],
  ["나우캐스트 차이", "README", f1(nvMean.diff), "validate-nowcast"],
  ["나우캐스트 CI 상한", "README", f1(nvMean.hi), "validate-nowcast"],
  ["나우캐스트 Holm p", "README", `Holm p=${nvMean.pHolm}`, "validate-nowcast"],
  ["나우캐스트 10분 MAE(채택)", "README", `${NV.holdout.mae[ch]}`, "validate-nowcast"],
  ["나우캐스트 10분 MAE(평균)", "README", `${NV.holdout.mae.mean}`, "validate-nowcast"],
  ["나우캐스트 80% 구간 포함", "README", `${RC.cover.pi80.x}/${RC.cover.pi80.n}`, "review-checks"],
  ["나우캐스트 90% 구간 포함", "README", `${RC.cover.pi90.x}/${RC.cover.pi90.n}`, "review-checks"],
  ["군집 부트스트랩 p", "README", `p=${RC.orig.vsMean.p}`, "review-checks"],
  ["주 가설 전체 Holm p", "README", `${RC.pooled.find((x: { test: string }) => x.test === "나우캐스트 T 대 mean").pHolmAll}`, "review-checks"],
  ["교차검증 개선", "README", `${RC.cvGainPct}%`, "review-checks"],
  ["만차 Brier(채택)", "README", `${OV.main.holdout[OV.main.chosen].brier}`, "validate-ops"],
  ["만차 Brier(기준0)", "README", `${OV.main.holdout.base.brier}`, "validate-ops"],
  ["만차 홀드아웃 날 수", "README", `${OV.main.n.holdout}일`, "validate-ops"],
  ["투어 첫날 T 오차", "README", `${RB.tour.errT.D1}`, "robustness"],
  ["투어 기존 T 오차", "README", `${RB.tour.errT.prior}`, "robustness"],
  ["투어 대상 건수", "README", `${RB.tour.n}건`, "robustness"],
  ["계획한 누출 점검 수", "README", `누출 점검 ${RB.checks.length}개`, "robustness"],
  ["새 세트 정답(함정 제외)", "README", `정답 ${frac(chNT.filter((r) => r.correct).length, chNT.length)}`, "eval-chat --set=holdout"],
  ["새 세트 함정", "README", `함정 ${frac(CH.rows.filter((r) => r.trap && r.correct).length, CH.rows.filter((r) => r.trap).length)}`, "eval-chat --set=holdout"],
  ["새 세트 출처", "README", `출처 표시 ${frac(CH.rows.filter((r) => r.hasSource).length, CH.rows.length)}`, "eval-chat --set=holdout"],
  ["새 세트 언어", "README", `질문 언어로 답한 비율 ${frac(CH.rows.filter((r) => r.langOk).length, CH.rows.length)}`, "eval-chat --set=holdout"],
  ["개발용 세트 정답(함정 제외)", "README", `정답 ${frac(ceNT.filter((r) => r.correct).length, ceNT.length)}`, "eval-chat"],
  ["개발용 세트 함정", "README", `함정 ${frac(CE.rows.filter((r) => r.trap && r.correct).length, CE.rows.filter((r) => r.trap).length)}이에요`, "eval-chat"],
  ["새 세트 규칙 경로 문항 수", "README", `규칙 ${CH.rows.filter((r) => r.route === "rules").length}문항`, "eval-chat --set=holdout"],
  ["세 구역 주차 분모", "README", `${PC.capacityEst.toLocaleString("en-US")}대`, "calibrate-parking"],
  ["세 구역 혼잡·만차 기준", "README", `혼잡 ${PC.thresholds.busyPct}% · 만차 ${PC.thresholds.fullPct}%`, "calibrate-parking"],
  ["채점 규칙 문서의 홀드아웃 T 오차", "rules", `${NV.holdout.errT[ch]}`, "validate-nowcast"],
  ["채점 규칙 문서의 Holm p", "rules", `${nvMean.pHolm}`, "validate-nowcast"],
];
let bad = 0;
for (const [what, doc, s, src] of claims) {
  const ok = DOC[doc].includes(s);
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${what}: "${s}" in ${doc} (scripts/${src}.ts)`);
}
if (bad) {
  console.error(`\n${bad}개 수치가 문서와 검증 출력 사이에서 다릅니다.`);
  process.exit(1);
}
console.log(`\n${claims.length}개 수치 모두 일치`);
