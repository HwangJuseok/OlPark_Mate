/**
 * 수치 일관성 검사 — README·문서에 적은 핵심 수치가 검증 스크립트 출력(JSON)과 같은지 확인한다. 다르면 실패(CI).
 * 사용: npx tsx scripts/check-numbers.ts
 */
import { readFileSync } from "node:fs";
import { DATASETS } from "../lib/data/registry";

const J = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const EV = J("data/processed/exit-validation.json");
const NV = J("data/processed/nowcast-validation.json");
const OV = J("data/processed/ops-validation.json");
const RB = J("data/processed/robustness.json");
const RC = J("data/processed/review-checks.json");
const LV = J("data/live-scoring/2026-11-29.result.json");
const lvRow = (n: string) => LV.nowcast.rows.find((r: { n: string }) => r.n === n);
const PC = J("data/processed/parking-calibration.json");
const C2 = J("eval/chat/holdout2/results-deployed.json") as { rows: { trap: boolean; correct: boolean; hasSource: boolean; langOk: boolean }[] };
const c2NT = C2.rows.filter((r) => !r.trap);
/** 윌슨 95% 신뢰구간(%) — README 의 구간은 이 계산과 같아야 한다 */
const wilson = (x: number, n: number, z = 1.96) => {
  const p = x / n, d = 1 + (z * z) / n, c = (p + (z * z) / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  const r = (v: number) => Math.round(v * 1000) / 10;
  return `[${r(c - h)}, ${r(c + h)}]`;
};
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
  ["holdout-2 정답(함정 제외)", "README", `**${frac(c2NT.filter((r) => r.correct).length, c2NT.length)}**`, "eval-chat --set=holdout2"],
  ["holdout-2 윌슨 CI", "README", wilson(c2NT.filter((r) => r.correct).length, c2NT.length), "check-numbers(윌슨)"],
  ["holdout-2 함정", "README", `함정 ${frac(C2.rows.filter((r) => r.trap && r.correct).length, C2.rows.filter((r) => r.trap).length)}에서`, "eval-chat --set=holdout2"],
  ["holdout-2 출처", "README", `출처 표시 ${frac(C2.rows.filter((r) => r.hasSource).length, C2.rows.length)}`, "eval-chat --set=holdout2"],
  ["holdout-1 윌슨 CI", "README", wilson(chNT.filter((r) => r.correct).length, chNT.length), "check-numbers(윌슨)"],
  ["개발용 세트 윌슨 CI", "README", wilson(ceNT.filter((r) => r.correct).length, ceNT.length), "check-numbers(윌슨)"],
  ["holdout-1 정답(함정 제외)", "README", `${frac(chNT.filter((r) => r.correct).length, chNT.length)} (`, "eval-chat --set=holdout"],
  ["holdout-1 함정", "README", `| ${frac(CH.rows.filter((r) => r.trap && r.correct).length, CH.rows.filter((r) => r.trap).length)} |`, "eval-chat --set=holdout"],
  ["holdout-2 언어", "README", `질문 언어로 답한 비율 ${frac(C2.rows.filter((r) => r.langOk).length, C2.rows.length)}`, "eval-chat --set=holdout2"],
  ["개발용 세트 정답(함정 제외)", "README", `${frac(ceNT.filter((r) => r.correct).length, ceNT.length)} (`, "eval-chat"],
  ["개발용 세트 함정", "README", `| ${frac(CE.rows.filter((r) => r.trap && r.correct).length, CE.rows.filter((r) => r.trap).length)} |`, "eval-chat"],
  ["세 구역 주차 분모", "README", `${PC.capacityEst.toLocaleString("en-US")}대`, "calibrate-parking"],
  ["세 구역 혼잡·만차 기준", "README", `혼잡 ${PC.thresholds.busyPct}% · 만차 ${PC.thresholds.fullPct}%`, "calibrate-parking"],
  ["실전 채점 실측 T", "README", `실측 ${LV.nowcast.T.toLocaleString("en-US")}대`, "score-live"],
  ["실전 채점 나우캐스트 오차", "README", `나우캐스트 오차 **${lvRow("나우캐스트 M2").eT.toLocaleString("en-US")}대**`, "score-live"],
  ["실전 채점 평균 오차", "README", `평균 곡선 ${lvRow("기준 a 평균").eT.toLocaleString("en-US")}대`, "score-live"],
  ["실전 채점 사전 곡선 MAE", "README", `사전 고정 곡선 ${LV.prior.mae}(평균보다 나쁨)`, "score-live"],
  ["실전 채점 평균 MAE", "README", `평균 ${LV.baseline.mae}`, "score-live"],
  ["채점 규칙 문서의 홀드아웃 T 오차", "rules", `${NV.holdout.errT[ch]}`, "validate-nowcast"],
  ["채점 규칙 문서의 Holm p", "rules", `${nvMean.pHolm}`, "validate-nowcast"],
];
// 데이터 연결 수: README 의 "한국체육산업개발 37종: 실시간 N · …" 은 레지스트리(tier ≠ X)와 실제 호출 점검(_api-status.json)에서 센다(최종 점검 2-1)
{
  const API = J("data/processed/_api-status.json").datasets as Record<string, { status: string; fallback?: string }>;
  const kspo = DATASETS.filter((d) => d.tier !== "X");
  const n = (f: (s: { status: string; fallback?: string }) => boolean) => kspo.filter((d) => API[d.key] && f(API[d.key])).length;
  const live = n((s) => s.status === "live"), file = n((s) => s.status === "file"), over = n((s) => s.status === "응답 형식 이상" && s.fallback === "file");
  const sample = n((s) => s.status === "응답 형식 이상" && s.fallback === "fixture"), noKey = n((s) => s.status === "키 없음"), none = n((s) => s.status === "어댑터 없음");
  claims.push(["한국체육산업개발 데이터 수", "README", `한국체육산업개발 데이터 ${kspo.length}종`, "check-numbers(registry)"]);
  // 다른 기관 데이터 수(공동 제공 데이터 포함 — D-083 에서 공연정보(통합)을 한국체육산업개발 데이터에서 옮김)
  claims.push(["다른 기관 데이터 수", "README", `**다른 기관 ${DATASETS.filter((d) => d.tier === "X").length}종**`, "check-numbers(registry)"]);
  // 0건인 분류(키 없음·미연결 — 2026-12-01 에 해당 3종을 목록에서 뺐다, D-082)는 README 문장에 적지 않는다. 다시 생기면 문장에도 나타나야 통과한다
  const tail = [noKey ? ` · 키 없음→샘플 ${noKey}` : "", none ? ` · 미연결 ${none}` : ""].join("");
  claims.push(["데이터 연결 상태", "README", `**한국체육산업개발 ${kspo.length}종**: 실시간 ${live} · 저장 파일 ${file} · 행 수 초과→파일 ${over} · 응답 형식 이상→샘플 ${sample}${tail}(`, "check-apis"]);
  if (live + file + over + sample + noKey + none !== kspo.length) claims.push(["데이터 연결 상태 합계(분류 밖 데이터 없음)", "README", " 합계 불일치", "check-apis"]);
  claims.push(["실시간이 아닌 데이터 수", "README", `실시간이 아닌 ${kspo.length - live}종`, "check-apis"]);
  const golden = Object.keys(J("eval/golden/tools.json"));
  claims.push(["도구 수·골든 건수", "README", `도구 ${new Set(golden.map((k) => k.split(" ")[0])).size}종 ${golden.length}건`, "tools-golden"]);
  const a11y = readFileSync("docs/a11y-report.md", "utf8").match(/(\d+)\s*(?:건|checks)/)?.[1];
  claims.push(["접근성 점검 건수", "README", `**${a11y}건**`, "a11y"]);
}
// "기관에 주는 것": README 의 데이터 문제 건수·분류별 개수는 docs/data-feedback.md 0절 요약 표(G-01…)의 행에서 센다(D-080)
{
  const rows = [...readFileSync("docs/data-feedback.md", "utf8").matchAll(/^\| G-\d{2} \| ([^|]+) \|/gm)].map((m) => m[1].trim());
  const by = new Map<string, number>();
  for (const c of rows) by.set(c, (by.get(c) ?? 0) + 1);
  claims.push(["기관에 주는 데이터 문제 건수", "README", `데이터 문제 ${rows.length}종(${[...by].map(([c, n]) => `${c} ${n}`).join(" · ")})`, "check-numbers(data-feedback 0절 표)"]);
}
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
