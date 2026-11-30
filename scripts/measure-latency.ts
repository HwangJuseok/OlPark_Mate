/**
 * 외부 API 전수 지연 측정(D-077) — 어댑터마다 loadFresh() 를 N회 실행해 소요 시간·결과 mode·오류 종류·행 수·응답 바이트·호출 횟수를 기록한다.
 *  - 앱과 같은 어댑터 코드를 그대로 쓴다(react-server 조건). 키 값은 출력하지 않는다(redact).
 *  - 외부 기관 부담 제한: 문화데이터광장(KCISA)은 호출 사이 5초, 동시 2개 이하 → KCISA 어댑터는 한 줄로 차례로, 그 밖(odcloud·KOPIS·서울시·기상청)은 다른 한 줄로.
 *  - TMAP 은 포함하지 않는다(별도 1회, 저장 금지). 사용: npx tsx --conditions=react-server --env-file=.env scripts/measure-latency.ts <out.json> [runs=3] [key ...]
 */
import { writeFileSync } from "node:fs";
import { AsyncLocalStorage } from "node:async_hooks";
import { getStatuses } from "../lib/data/adapter";
import { adapters } from "../lib/data/index";
import { DATASET_MAP } from "../lib/data/registry";
import { redact } from "./lib/redact";

type Run = { ms: number; mode: string; count: number; error?: string; errorKind?: string; calls: number; bytes: number; hosts: string[] };
type Row = { key: string; auth: string; background: boolean; runs: Run[]; median: number; max: number };

// fetch 를 감싸 호출 횟수·응답 바이트를 센다(본문은 그대로 전달). 두 줄(lane)이 동시에 돌므로 AsyncLocalStorage 로 측정 중인 어댑터에 귀속시킨다
type Counter = { calls: number; bytes: number; hosts: Set<string> };
const als = new AsyncLocalStorage<Counter>();
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const c = als.getStore();
  if (c) {
    c.calls++;
    try { c.hosts.add(new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url).host); } catch { /* ignore */ }
  }
  const res = await realFetch(input, init);
  if (c) c.bytes += (await res.clone().arrayBuffer().catch(() => new ArrayBuffer(0))).byteLength;
  return res;
}) as typeof fetch;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0; };

async function measure(key: string, fn: () => Promise<{ mode: string; count: number }>, runs: number, gapMs: number, background: boolean, auth: string): Promise<Row> {
  const out: Run[] = [];
  for (let i = 0; i < runs; i++) {
    if (i > 0) await sleep(gapMs);
    const c: Counter = { calls: 0, bytes: 0, hosts: new Set() };
    const t0 = Date.now();
    let mode = "error", count = 0, error: string | undefined, errorKind: string | undefined;
    try {
      const r = await als.run(c, fn);
      mode = r.mode; count = r.count;
    } catch (e) { error = redact(e instanceof Error ? e.message : String(e)); }
    const ms = Date.now() - t0;
    const st = getStatuses().find((s) => s.key === key);
    if (st?.liveError && mode !== "live") { error = redact(st.liveError); errorKind = st.errorKind; }
    out.push({ ms, mode, count, error, errorKind, calls: c.calls, bytes: c.bytes, hosts: [...c.hosts] });
    console.log(`${key.padEnd(18)} #${i + 1} ${String(ms).padStart(6)}ms ${mode.padEnd(7)} n=${String(count).padStart(5)} calls=${c.calls} bytes=${c.bytes}${error ? ` ${errorKind ?? ""} ${error}` : ""}`);
  }
  return { key, auth, background, runs: out, median: median(out.map((r) => r.ms)), max: Math.max(...out.map((r) => r.ms)) };
}

async function main() {
  const outFile = process.argv[2] ?? "docs/_latency.json";
  const runs = Number(process.argv[3] ?? 3);
  const only = process.argv.slice(4);
  const { isBackground } = await import("../lib/data/adapter");
  const keys = Object.keys(adapters).filter((k) => !only.length || only.includes(k));
  const kcisa = keys.filter((k) => DATASET_MAP[k]?.auth === "kcisa");
  const other = keys.filter((k) => DATASET_MAP[k]?.auth !== "kcisa");
  const rows: Row[] = [];
  const lane = async (list: string[], gap: number) => {
    for (const k of list) {
      const a = adapters[k as keyof typeof adapters];
      const bg = isBackground(k) || k === "perf" || k === "kopis"; // 어댑터 spec.background: true 인 둘
      rows.push(await measure(k, async () => { const d = await a.loadFresh(); return { mode: d.source.mode, count: d.items.length }; }, runs, gap, bg, DATASET_MAP[k]?.auth ?? DATASET_MAP[k]?.envKey?.toString() ?? "public"));
      await sleep(gap);
    }
  };
  // 보조 API(앱과 같은 로더)
  const aux = async () => {
    if (only.length) return;
    const { fetchKma } = await import("../lib/data/kma");
    rows.push(await measure("kmaForecast", async () => { const w = await fetchKma(); return { mode: "live", count: w.hours.length }; }, runs, 1000, false, "KMA_KEY|DATA_GO_KR_KEY"));
    rows.push(await measure("openMeteo", async () => { const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=37.5207&longitude=127.1214&current=temperature_2m,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,precipitation,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=Asia%2FSeoul&forecast_days=7", { signal: AbortSignal.timeout(2500) }); const j = await r.json(); return { mode: r.ok ? "live" : "error", count: j.hourly?.time?.length ?? 0 }; }, runs, 1000, false, "public"));
    const seoulKey = process.env.SEOUL_OPEN_API_KEY;
    if (seoulKey) {
      rows.push(await measure("seoulCity", async () => { const r = await fetch(`http://openapi.seoul.go.kr:8088/${encodeURIComponent(seoulKey)}/json/citydata/1/5/${encodeURIComponent("올림픽공원")}`, { signal: AbortSignal.timeout(2500) }); const j = await r.json(); const p = j?.CITYDATA?.LIVE_PPLTN_STTS?.[0]; return { mode: p ? "live" : "error", count: p ? 1 + (p.FCST_PPLTN?.length ?? 0) : 0 }; }, runs, 1000, false, "SEOUL_OPEN_API_KEY"));
      const sk = process.env.SEOUL_SUBWAY_API_KEY || seoulKey;
      rows.push(await measure("seoulSubway", async () => { const r = await fetch(`http://swopenapi.seoul.go.kr/api/subway/${encodeURIComponent(sk)}/json/realtimeStationArrival/0/8/${encodeURIComponent("올림픽공원(한국체대)")}`, { signal: AbortSignal.timeout(2500) }); const j = await r.json(); const n = j?.realtimeArrivalList?.length ?? 0; return { mode: n ? "live" : "error", count: n }; }, runs, 1000, false, "SEOUL_SUBWAY_API_KEY|SEOUL_OPEN_API_KEY"));
    }
    // odcloud swagger(spec 조회) — 데이터셋 16개를 한 번씩. 어댑터 측정에서 이미 조회된 ID 는 메모리 캐시(specCache)에 맞아 0ms 로 나온다(실제 조회 시간은 어댑터 1회차 calls=2 에 포함)
    const { ODCLOUD_DATASETS, resolveOdcloud } = await import("../lib/data/odcloudSpec");
    const specRuns: Run[] = [];
    for (const pk of Object.values(ODCLOUD_DATASETS)) {
      const c: Counter = { calls: 0, bytes: 0, hosts: new Set() };
      const t0 = Date.now();
      let err: string | undefined;
      try { await als.run(c, () => resolveOdcloud(pk, 10000)); } catch (e) { err = String(e); }
      specRuns.push({ ms: Date.now() - t0, mode: err ? "error" : "live", count: 1, error: err, calls: c.calls, bytes: c.bytes, hosts: [...c.hosts] });
      await sleep(300);
    }
    rows.push({ key: "odcloudSwagger", auth: "public", background: false, runs: specRuns, median: median(specRuns.map((r) => r.ms)), max: Math.max(...specRuns.map((r) => r.ms)) });
    console.log(`odcloudSwagger     16 specs median ${median(specRuns.map((r) => r.ms))}ms max ${Math.max(...specRuns.map((r) => r.ms))}ms`);
  };
  await Promise.all([lane(kcisa, 5000), (async () => { await lane(other, 500); await aux(); })()]);
  rows.sort((a, b) => b.median - a.median);
  writeFileSync(outFile, redact(JSON.stringify({ measuredAt: new Date().toISOString(), runs, rows }, null, 1)));
  console.log(`→ ${outFile}`);
}
void main().then(() => process.exit(0));
