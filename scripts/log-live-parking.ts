/**
 * 공연일 실시간 주차 수집기 — 5분마다 동2·남2·북2 구역 재차 대수(기존 실시간 주차 어댑터, loadFresh)를 CSV 에 덧붙인다.
 *  - 기록: collected_at_kst, parking_sum, status, note  (키 값은 어디에도 쓰지 않는다)
 *  - 실패하면 10초 뒤 1번 더. 그래도 실패면 status 에 이유를 남기고 값은 비운다.
 *  - 기간: 공연 시작 2시간 전부터 다음 날 02:00 까지(예측 파일의 시작 시각 기준). 시작 전이면 기다린다.
 * 사용(로컬, 노트북 켜 두기):
 *   npx tsx --conditions=react-server --env-file=.env scripts/log-live-parking.ts 2026-11-29
 *   [--out=data/live-scoring/2026-11-29.csv] [--max-minutes=345]  (GitHub Actions 백업은 6시간 제한 때문에 --max-minutes)
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";

const date = process.argv[2];
const arg = (n: string) =>
  process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? ""))
  throw new Error("사용: log-live-parking.ts <YYYY-MM-DD>");
const out = arg("out") ?? `data/live-scoring/${date}.csv`;
const pred = JSON.parse(
  readFileSync(`data/live-scoring/${date}.prediction.json`, "utf8"),
) as { show: { start: string } };
const kst = (ms: number) =>
  new Date(ms + 9 * 3600e3).toISOString().slice(0, 19).replace("T", " ");
const at = (d: string, hhmm: string) => Date.parse(`${d}T${hhmm}:00+09:00`);
const from = at(date, pred.show.start) - 2 * 3600e3;
const next = new Date(Date.parse(`${date}T00:00:00Z`) + 86400e3)
  .toISOString()
  .slice(0, 10);
const until = Math.min(
  at(next, "02:00"),
  Date.now() + Number(arg("max-minutes") ?? 1e9) * 60e3,
);
const sleep = (ms: number) =>
  new Promise((r) => setTimeout(r, Math.max(0, ms)));

async function readOnce(): Promise<{ value?: number; status: string }> {
  const { adapters } = await import("../lib/data");
  try {
    const ds = await adapters.parkingLive.loadFresh();
    const v = ds.items[0]?.total;
    if (ds.source.mode === "live" && Number.isFinite(v))
      return { value: v, status: "ok" };
    return { status: `not-live(${ds.source.mode})` };
  } catch (e) {
    return {
      status: `error(${e instanceof Error ? e.message.slice(0, 60) : "unknown"})`,
    };
  }
}

async function main() {
  if (!existsSync(out))
    appendFileSync(out, "collected_at_kst,parking_sum,status,note\n");
  if (Date.now() < from) {
    console.log(`수집 시작 ${kst(from)} 까지 기다립니다…`);
    // 한 번에 길게 자지 않고 1분마다 확인(노트북 잠자기·시계 변경에도 제때 시작)
    while (Date.now() < from) await sleep(Math.min(60_000, from - Date.now()));
  }
  console.log(
    `수집: ${kst(Math.max(from, Date.now()))} ~ ${kst(until)} → ${out}`,
  );
  while (Date.now() < until) {
    let r = await readOnce();
    let note = "";
    if (r.status !== "ok") {
      await sleep(10_000);
      r = await readOnce();
      note = "retried";
    }
    const line = `${kst(Date.now())},${r.value ?? ""},${r.status},${note}`;
    appendFileSync(out, line + "\n");
    console.log(line);
    // 다음 5분 경계(…:00, :05, :10 …)
    const step = 5 * 60e3;
    const nextAt = Math.ceil((Date.now() + 1000) / step) * step;
    while (Date.now() < nextAt)
      await sleep(Math.min(30_000, nextAt - Date.now()));
  }
  console.log("수집 끝");
  process.exit(0);
}
void main();
