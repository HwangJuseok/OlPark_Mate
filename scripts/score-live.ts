/**
 * 공연일 사후 채점 — docs/live-scoring/<date>-rules.md 에 미리 고정한 규칙 그대로 계산한다(규칙은 고치지 않는다).
 * 입력: data/live-scoring/<date>.prediction.json(사전 고정 예측) + 수집 CSV(로컬 <date>.csv, 있으면 Actions 백업 *.actions*.csv 도 합침)
 * 출력: docs/live-scoring/<date>-result.md
 * 사용: npx tsx scripts/score-live.ts 2026-11-29 [--csv=a.csv,b.csv]
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const date = process.argv[2];
const arg = (n: string) =>
  process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? ""))
  throw new Error("사용: score-live.ts <YYYY-MM-DD>");
const P = JSON.parse(
  readFileSync(`data/live-scoring/${date}.prediction.json`, "utf8"),
);
const files =
  arg("csv")?.split(",") ??
  readdirSync("data/live-scoring")
    .filter((f) => f.startsWith(date) && f.endsWith(".csv"))
    .map((f) => `data/live-scoring/${f}`);
const t = (s: string) => Date.parse(s.replace(" ", "T") + "+09:00");
const pts = new Map<number, number>();
for (const f of files.filter(existsSync))
  for (const line of readFileSync(f, "utf8").trim().split(/\r?\n/).slice(1)) {
    const [ts, v, status] = line.split(",");
    if (status === "ok" && v !== "")
      pts.set(Math.round(t(ts) / 60e3) * 60e3, Number(v)); // 같은 분은 하나로
  }
const series = [...pts.entries()].sort((a, b) => a[0] - b[0]);
const at = (hhmm: string, dayOffset = 0) =>
  t(`${date} ${hhmm}:00`) + dayOffset * 86400e3;
const END = at(P.show.scheduledEnd);
const START = at(P.show.start);
const MIN = 60e3;
// 규칙 2: 선형 보간, 양쪽 이웃 중 하나라도 15분보다 멀면 빈칸
const occ = (ms: number): number | null => {
  let lo: [number, number] | null = null;
  let hi: [number, number] | null = null;
  for (const p of series) {
    if (p[0] <= ms) lo = p;
    if (p[0] >= ms) {
      hi = p;
      break;
    }
  }
  if (!lo || !hi || ms - lo[0] > 15 * MIN || hi[0] - ms > 15 * MIN) return null;
  if (hi[0] === lo[0]) return lo[1];
  return lo[1] + ((hi[1] - lo[1]) * (ms - lo[0])) / (hi[0] - lo[0]);
};
const K = 12;
const drop = Array.from({ length: K }, (_, k) => {
  const a = occ(END + k * 10 * MIN);
  const b = occ(END + (k + 1) * 10 * MIN);
  return a === null || b === null ? null : a - b;
});
const have = drop
  .map((x, k) => [x, k] as const)
  .filter(([x]) => x !== null) as [number, number][];
const mae = (pred: number[]) =>
  have.length
    ? have.reduce((s, [x, k]) => s + Math.abs(pred[k] - x), 0) / have.length
    : NaN;
const r1 = (x: number) => Math.round(x * 10) / 10;
const clock = (ms: number) =>
  new Date(ms + 9 * 3600e3).toISOString().slice(11, 16);

// 규칙 4: 90% 완료 — 종료 60분 전~30분 후 수집값 최고점 → 다음 날 02:00 까지 바닥 → 감소량의 90% 가 처음 이루어진 수집 시각
const win = series.filter(
  ([ms]) => ms >= END - 60 * MIN && ms <= END + 30 * MIN,
);
let clear90: {
  peak: number;
  peakAt: number;
  floor: number;
  at: number;
} | null = null;
if (win.length) {
  const [peakAt, peak] = win.reduce((a, b) => (b[1] > a[1] ? b : a));
  const after = series.filter(([ms]) => ms >= peakAt && ms <= at("02:00", 1));
  const floor = Math.min(...after.map(([, v]) => v));
  const hit = after.find(([, v]) => v <= peak - 0.9 * (peak - floor));
  if (hit) clear90 = { peak, peakAt, floor, at: hit[0] };
}
// 규칙 5: 피크 10분 구간
const argmax = (a: (number | null)[]) =>
  a.reduce<number>(
    (bi, x, i) => ((x ?? -Infinity) > (a[bi] ?? -Infinity) ? i : bi),
    0,
  );
const actPeak = have.length ? argmax(drop) : -1;
// 규칙 6: 공연 중 최대 재차
const during = series
  .filter(([ms]) => ms >= START && ms <= END)
  .map(([, v]) => v);
const maxDuring = during.length ? Math.max(...during) : null;

const M = P.model;
const B = P.baseline;
const clearErr = (minutesAfterEnd: number) =>
  clear90
    ? Math.round(Math.abs(END + minutesAfterEnd * MIN - clear90.at) / MIN)
    : null;
const enough = have.length >= 6;
const row = (name: string, pred: number[], peakIdx: number, clr: number) =>
  `| ${name} | ${enough ? r1(mae(pred)) : "판정 불가"} | ${clearErr(clr) ?? "판정 불가"} | ${actPeak < 0 ? "판정 불가" : Math.abs(peakIdx - actPeak) <= 1 ? `적중(±10분)${peakIdx === actPeak ? ", 정확히 같음" : ""}` : "빗나감"} |`;

const md = [
  `# ${date} ${P.venueName} 실시간 채점 결과`,
  "",
  `- 규칙: [${date}-rules.md](${date}-rules.md) (공연 전 커밋으로 고정) · 예측: \`data/live-scoring/${date}.prediction.json\` · 이 문서: \`scripts/score-live.ts\` 출력(${new Date().toISOString()})`,
  `- 수집 파일: ${files
    .filter(existsSync)
    .map((f) => `\`${f}\``)
    .join(
      ", ",
    )} · 정상 수집 ${series.length}개(${series.length ? `${clock(series[0][0])} ~ ${clock(series.at(-1)![0])}` : "-"})`,
  `- 종료 예정 ${P.show.scheduledEnd}(KOPIS 시작 ${P.show.start} + 러닝타임 ${P.show.runtimeMin}분) 기준으로 정렬. 채점에 쓴 10분 칸 ${have.length}/${K}개${enough ? "" : " — 6개 미만이라 MAE 는 판정 불가(규칙 3)"}`,
  "",
  "## 지표",
  "",
  "| 모델 | 10분 재차 감소 MAE(대) | 90% 감소 완료 시각 오차(분) | 감소 피크 10분 구간 |",
  "|---|---|---|---|",
  row(
    "출차 모델 방법(사전 고정)",
    M.drop10.p50,
    M.peakBin.index,
    M.clear90.minutesAfterEnd,
  ),
  row(
    "기준 모델: 행사일 평균 곡선",
    B.drop10,
    B.peakBin.index,
    B.clear90.minutesAfterEnd,
  ),
  "",
  `- 90% 감소 완료(실측): ${clear90 ? `최고점 ${clear90.peak.toLocaleString()}대(${clock(clear90.peakAt)}) → 바닥 ${clear90.floor.toLocaleString()}대, 90% 완료 ${clock(clear90.at)}` : "판정 불가(수집값 부족)"} · 예측: 모델 ${M.clear90.at}, 기준 ${B.clear90.at}`,
  `- 감소 피크(실측): ${actPeak < 0 ? "판정 불가" : `${actPeak}번째 칸(${clock(END + actPeak * 10 * MIN)}~${clock(END + (actPeak + 1) * 10 * MIN)})`} · 예측: 모델 ${M.peakBin.window}, 기준 ${B.peakBin.window}`,
  `- 공연 중 최대 재차(실측): ${maxDuring ?? "판정 불가"}대 · 예측 중앙값 ${M.maxDuringShow.p50}대(90% 상단 ${M.maxDuringShow.p90}대)${maxDuring !== null ? ` → 오차 ${Math.abs(maxDuring - M.maxDuringShow.p50)}대, 90% 상단 ${maxDuring <= M.maxDuringShow.p90 ? "안" : "밖"}` : ""}`,
  "",
  "## 10분 칸별",
  "",
  "| 칸 | 시각 | 실측 감소 | 모델 중앙값 | 모델 90% 상단 | 기준(평균) |",
  "|---|---|---|---|---|---|",
  ...drop.map(
    (x, k) =>
      `| ${k} | ${clock(END + k * 10 * MIN)}~${clock(END + (k + 1) * 10 * MIN)} | ${x === null ? "빈칸" : Math.round(x)} | ${M.drop10.p50[k]} | ${M.drop10.p90[k]} | ${B.drop10[k]} |`,
  ),
  "",
  "## 해석할 때 주의(규칙 7 그대로)",
  "",
  "- 공연 1회 채점이라 통계적 유의성은 말할 수 없다. 모델이 기준보다 나았는지 못했는지를 그대로 적는다.",
  "- 실측은 동2·남2·북2 구역 재차 감소량이다(공연 후 입차가 있으면 그만큼 감소가 작게 잡힌다). 예측도 같은 양으로 만들었다.",
  "",
];
writeFileSync(`docs/live-scoring/${date}-result.md`, md.join("\n"));
console.log(md.slice(0, 16).join("\n"));
