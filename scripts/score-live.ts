/**
 * 공연일 사후 채점 — docs/live-scoring/<date>-rules.md 에 미리 고정한 규칙 그대로 계산한다(규칙은 고치지 않는다).
 * 입력: data/live-scoring/<date>.prediction.json(사전 고정 예측) + 수집 CSV(로컬 <date>.csv, 있으면 Actions 백업 *.actions*.csv 도 합침)
 * 출력: docs/live-scoring/<date>-result.md
 * 사용: npx tsx scripts/score-live.ts 2026-11-29 [--csv=a.csv,b.csv]
 */
import { execFileSync } from "node:child_process";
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
// ── 수집 점검(공백·재시도·이상값 후보) — 있는 그대로 보고하고 아무것도 빼지 않는다
const rawRows = files.filter(existsSync).flatMap((f) => readFileSync(f, "utf8").trim().split(/\r?\n/).slice(1).map((l) => l.split(",")));
const byStatus = new Map<string, number>();
for (const r of rawRows) byStatus.set(r[2] || "(빈칸)", (byStatus.get(r[2] || "(빈칸)") ?? 0) + 1);
const retried = rawRows.filter((r) => r[3] === "retried").length;
const gaps = series.slice(1).map((p, i) => ({ from: series[i][0], to: p[0], min: (p[0] - series[i][0]) / MIN })).filter((g) => g.min > 10).sort((a, b) => b.min - a.min);
const jumps = series.slice(1).map((p, i) => ({ at: p[0], d: p[1] - series[i][1], min: (p[0] - series[i][0]) / MIN })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 3);
md.push(
  "## 수집 점검(있는 그대로)",
  "",
  `- 기록 ${rawRows.length}줄: ${[...byStatus.entries()].map(([k, v]) => `${k} ${v}`).join(" · ")} · 재시도 표시 ${retried}줄`,
  `- 10분 넘는 공백 ${gaps.length}곳${gaps.length ? `: ${gaps.slice(0, 5).map((g) => `${clock(g.from)}→${clock(g.to)}(${Math.round(g.min)}분)`).join(", ")}` : ""}`,
  `- 이웃 기록 간 변화가 가장 큰 3곳(이상값 후보, 제외하지 않음): ${jumps.map((j) => `${clock(j.at)} ${j.d > 0 ? "+" : ""}${j.d}대/${Math.round(j.min)}분`).join(", ") || "-"}`,
  "",
);

// ── 나우캐스트(별도 고정 규칙: docs/live-scoring/<date>-nowcast.md)
const NCF = `data/live-scoring/${date}.nowcast.json`;
let headline = "";
const res: Record<string, unknown> = { date, collected: series.length, scoredBins: have.length, prior: { mae: enough ? r1(mae(M.drop10.p50)) : null }, baseline: { mae: enough ? r1(mae(B.drop10)) : null } };
if (existsSync(NCF)) {
  const NC = JSON.parse(readFileSync(NCF, "utf8"));
  const tEnd = occ(END), t3 = occ(END + 180 * MIN);
  const T = tEnd === null || t3 === null ? null : tEnd - t3;
  let committed = "";
  try {
    committed = execFileSync("git", ["log", "--diff-filter=A", "--format=%cI", "--", NCF], { encoding: "utf8" }).trim().split("\n").at(-1) ?? "";
  } catch {
    committed = "";
  }
  const valid = NC.status === "ok" && committed !== "" && Date.parse(committed) < END;
  const cand: [string, { total3h: number; drop10: number[] } | null][] = [
    ["나우캐스트 " + NC.model, NC.nowcast],
    ["기준 a 평균", NC.baselines.mean],
    ["기존 모델(그룹 중앙값)", NC.baselines.prior],
    ["기준 c 좌석 비례", NC.baselines.seat],
  ];
  const rows = cand.map(([n, p]) => ({ n, eT: p && T !== null ? Math.abs(p.total3h - T) : null, mae: p && enough ? r1(mae(p.drop10)) : null, T: p?.total3h ?? null }));
  md.push(
    `## 나우캐스트 채점(규칙: [${date}-nowcast.md](${date}-nowcast.md))`,
    "",
    `- 입력: ${NC.input.at} 세 구역 ${NC.input.parkingSum ?? "빈칸"}대 − 평소 ${NC.input.typical}대 = X ${NC.input.X ?? "빈칸"} · 좌석 ${NC.input.seats}(두 공연 합산) · 상태 ${NC.status}`,
    `- 파일 첫 커밋 ${committed || "없음"} → ${valid ? "종료 예정 전 커밋, 유효" : "**무효**(입력 없음 또는 종료 예정 뒤 커밋)"}`,
    `- 실측 T(19:10 재차 − 22:10 재차, 보간): ${T === null ? "빈칸 → T 채점 불가(채점 규칙 1)" : Math.round(T) + "대"}`,
    "",
    "| 예측 | 3시간 총 출차량 예측 | T 절대오차(주) | 10분 MAE(보조) |",
    "|---|---|---|---|",
    ...rows.map((r) => `| ${r.n} | ${r.T ?? "-"} | ${r.eT === null ? "판정 불가" : Math.round(r.eT)} | ${r.mae ?? "판정 불가"} |`),
    `| 사전 고정 예측(출차 모델 방법) | - | - | ${enough ? r1(mae(M.drop10.p50)) : "판정 불가"} |`,
    "",
    "- 공연 하루, 두 공연 합산 한 건이라 유의성 검정은 하지 않는다(채점 규칙 5). 세 구역 합계로는 KSPO DOME과 올림픽홀을 나눌 수 없다.",
    "",
  );
  const nc = rows[0], mean = rows[1];
  headline = !valid
    ? "나우캐스트는 고정 규칙상 무효(입력 없음 또는 커밋 시각)."
    : nc.eT === null
      ? "실측 T를 만들 수 없어 나우캐스트 T 채점 불가."
      : `실측 3시간 출차 ${Math.round(T!)}대 — 나우캐스트 오차 ${Math.round(nc.eT)}대, 평균 기준 ${Math.round(mean.eT!)}대 → ${nc.eT < mean.eT! ? "나우캐스트가 나음" : nc.eT === mean.eT ? "같음" : "**평균이 나음**"}(공연 1회, 유의성 판단 불가). 10분 MAE: 나우캐스트 ${nc.mae ?? "판정 불가"} · 평균 ${mean.mae ?? "판정 불가"} · 사전 고정 ${enough ? r1(mae(M.drop10.p50)) : "판정 불가"}.`;
  Object.assign(res, { nowcast: { valid, committed, T: T === null ? null : Math.round(T), rows } });
} else headline = "나우캐스트 파일이 없어 채점하지 않음.";
res.headline = headline;
res.gaps = gaps.length;
res.statuses = Object.fromEntries(byStatus);
writeFileSync(`docs/live-scoring/${date}-result.md`, md.join("\n"));
writeFileSync(`data/live-scoring/${date}.result.json`, JSON.stringify(res, null, 1) + "\n");
console.log(md.slice(0, 16).join("\n"), "\n", headline);
