/**
 * 오늘 공연 나우캐스트 — 규칙: docs/live-scoring/<date>-nowcast.md (공연 전 커밋으로 고정)
 * 17:30 수집값(세 구역 parking_sum) → 초과 재차 X → 채택 모델(data/processed/nowcast-model.json)로 종료 후 3시간 총 출차량·10분 곡선.
 * 사용(수집기와 별도 터미널):
 *   npx tsx scripts/run-nowcast.ts 2026-11-29 --wait --commit     (17:31 까지 기다렸다가 계산·커밋·push)
 *   npx tsx scripts/run-nowcast.ts 2026-11-29 --commit            (17:31 이후 수동 실행)
 *  → data/live-scoring/<date>.nowcast.json
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const date = process.argv[2];
const has = (n: string) => process.argv.includes(`--${n}`);
const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) throw new Error("사용: run-nowcast.ts <YYYY-MM-DD> [--wait] [--commit]");
const SEATS = Number(arg("seats") ?? 17452); // 규칙: KSPO DOME 15,000 + 올림픽홀 2,452 (두 공연 합산)
const INPUT_AT = arg("at") ?? "17:30";

const at = (hhmm: string) => Date.parse(`${date}T${hhmm}:00+09:00`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

/** 규칙 1: ok 기록만, 양쪽 15분 이내 기록 사이 선형 보간(사전 고정 채점 규칙과 같다) */
function readingAt(t: number) {
  const files = readdirSync("data/live-scoring").filter((f) => f.startsWith(date) && f.endsWith(".csv"));
  const pts = new Map<number, number>();
  for (const f of files)
    for (const line of readFileSync(`data/live-scoring/${f}`, "utf8").split(/\r?\n/).slice(1)) {
      const [ts, v, st] = line.split(",");
      if (st !== "ok" || !v) continue;
      const ms = Date.parse(ts.replace(" ", "T") + "+09:00");
      pts.set(Math.floor(ms / 60000) * 60000, Number(v));
    }
  const s = [...pts.entries()].sort((a, b) => a[0] - b[0]);
  const before = s.filter(([x]) => x <= t).at(-1);
  const after = s.find(([x]) => x >= t);
  if (!before || !after) return { value: null, n: s.length };
  if (before[0] === after[0]) return { value: before[1], n: s.length, used: [before, after] };
  if (t - before[0] > 15 * 60e3 || after[0] - t > 15 * 60e3) return { value: null, n: s.length };
  const v = before[1] + ((after[1] - before[1]) * (t - before[0])) / (after[0] - before[0]);
  return { value: v, n: s.length, used: [before, after] };
}

async function main() {
  const tIn = at(INPUT_AT);
  if (has("wait")) {
    // 17:30 다음 기록(17:35)까지 들어오도록 17:36 까지 기다린다
    const go = tIn + 6 * 60e3;
    console.log(`입력 시각 ${INPUT_AT} — ${new Date(go + 9 * 3600e3).toISOString().slice(11, 16)} 까지 기다립니다…`);
    while (Date.now() < go) await sleep(Math.min(60_000, go - Date.now()));
  }
  const M = JSON.parse(readFileSync("data/processed/nowcast-model.json", "utf8"));
  const pred = JSON.parse(readFileSync(`data/live-scoring/${date}.prediction.json`, "utf8"));
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
  const bin = Math.round((+INPUT_AT.slice(0, 2) * 60 + +INPUT_AT.slice(3, 5)) / 10);
  const typical = M.typical.byDow[dow][bin] as number;
  const r = readingAt(tIn);
  const weekend = dow === 0 || dow === 6 ? 1 : 0;
  const b = M.params.b as number[];
  const g = M.groups[pred.model.groupUsed] ?? M.groups["*|*|*"];
  const curve = (T: number) => (M.params.shape as number[]).map((v) => Math.round(v * T));
  const X = r.value == null ? null : r.value - typical;
  const T = X == null ? null : b[0] + b[1] * X + (b[2] * SEATS) / 1000 + b[3] * weekend;
  const seatT = SEATS * M.params.seatRatio;
  const out = {
    date,
    rules: `docs/live-scoring/${date}-nowcast.md`,
    model: M.chosen,
    status: X == null ? "void(17:30 수집값 없음 — 규칙 3)" : "ok",
    input: { at: INPUT_AT, parkingSum: r.value == null ? null : Math.round(r.value), typical, X: X == null ? null : Math.round(X), seats: SEATS, weekend, readings: r.n },
    scheduledEnd: pred.show.scheduledEnd,
    nowcast: T == null ? null : { total3h: Math.round(T), drop10: curve(T) },
    baselines: {
      mean: { total3h: Math.round(M.params.meanT), drop10: (M.params.meanCurve as number[]).map(Math.round) },
      prior: { group: pred.model.groupUsed, total3h: Math.round(g.medT), drop10: (g.p50 as number[]).map(Math.round) },
      seat: { total3h: Math.round(seatT), drop10: curve(seatT) },
    },
    modelSha256: createHash("sha256").update(readFileSync("data/processed/nowcast-model.json")).digest("hex"),
    createdAt: new Date().toISOString(),
  };
  const path = `data/live-scoring/${date}.nowcast.json`;
  if (existsSync(path) && !has("force")) throw new Error(`${path} 가 이미 있음(덮어쓰려면 --force — 규칙상 첫 결과만 채점)`);
  writeFileSync(path, JSON.stringify(out, null, 1) + "\n");
  console.log(JSON.stringify(out, null, 1));
  if (has("commit")) {
    execFileSync("git", ["add", path], { stdio: "inherit" });
    execFileSync("git", ["commit", "-m", `Nowcast ${date} ${INPUT_AT} (frozen before show end)`], { stdio: "inherit" });
    execFileSync("git", ["push"], { stdio: "inherit" });
  }
}
void main();
