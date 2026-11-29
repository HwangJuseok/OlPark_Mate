/**
 * 도구 응답 골든 파일 — 챗봇·MCP 도구 16종의 대표 호출 응답을 저장해 두고, 화면·디자인 작업 뒤에도 **글자 하나 다르지 않은지** 확인한다.
 *  - 조건: 저장본만(OLPARK_OFFLINE=1), '지금' = 2026-11-29 15:00 KST 고정 → 실시간 값·시각 의존 값이 끼지 않는다.
 *  - 사용: npx tsx --conditions=react-server scripts/tools-golden.ts            (eval/golden/tools.json 저장 — 처음 한 번, 또는 의도한 도구 변경 뒤에만)
 *         npx tsx --conditions=react-server scripts/tools-golden.ts --check    (저장본과 비교, 다르면 종료 코드 1 + 다른 호출 목록)
 *  - TMAP 저장본(data/processed/venueAccess.json)은 공개 저장소에 없다(D-072). 공개 대체 파일만 있으면 그 값을 쓰는
 *    plan_trip_home·get_station_access 호출은 "TMAP 저장본 없음(비공개)"으로 건너뛰고 나머지를 비교한다. 저장(--check 없이)은 거부한다.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";
const OUT = "eval/golden/tools.json";
const T = "2026-11-29";
const LANGS = ["ko", "en", "ja", "zh"] as const;

const CALLS: [string, Record<string, unknown>][] = [
  ...LANGS.map((lang) => ["get_events", { date_from: T, date_to: T, lang }] as [string, Record<string, unknown>]),
  ["get_events", { date_from: "2026-12-01", date_to: "2026-12-31", lang: "en" }],
  ...LANGS.map((lang) => ["get_parking_status", { lang }] as [string, Record<string, unknown>]),
  ...LANGS.map((lang) => ["predict_exit_wait", { venue: "kspodome", event_date: T, minutes_after_end: 0, lang }] as [string, Record<string, unknown>]),
  ["predict_exit_wait", { venue: "olympichall", event_date: T, minutes_after_end: 25, lang: "en" }],
  ...LANGS.map((lang) => ["plan_trip_home", { venue: "kspodome", event_date: T, lang }] as [string, Record<string, unknown>]),
  ...LANGS.map((lang) => ["get_station_access", { venue: "olympichall", lang }] as [string, Record<string, unknown>]),
  ["get_station_access", { venue: "kspodome", lang: "en" }],
  ["get_station_access", { venue: "arena", lang: "zh" }],
  ...LANGS.map((lang) => ["get_weather", { date: T, lang }] as [string, Record<string, unknown>]),
  ["get_weather", { date: "2026-11-30", lang: "en" }],
  ...LANGS.map((lang) => ["search_lost_items", { query: "휴대폰", lang }] as [string, Record<string, unknown>]),
  ["search_lost_items", { query: "wallet", lang: "en" }],
  ...LANGS.map((lang) => ["find_facilities", { type: "화장실", near: "KSPO DOME", lang }] as [string, Record<string, unknown>]),
  ["find_facilities", { type: "흡연구역", near: "KSPO DOME", lang: "en" }],
  ...LANGS.map((lang) => ["suggest_park_course", { minutes: 45, lang }] as [string, Record<string, unknown>]),
  ...LANGS.map((lang) => ["get_local_sports", { type: "pool", query: "아쿠아로빅 토", lang }] as [string, Record<string, unknown>]),
  ["get_local_sports", { type: "center", lang: "ko" }],
  ["get_local_sports", { type: "nearby", lang: "en" }],
  ...LANGS.map((lang) => ["get_notices", { limit: 5, lang }] as [string, Record<string, unknown>]),
  ...LANGS.map((lang) => ["search_faq", { query: "주차 요금", lang }] as [string, Record<string, unknown>]),
  ["search_faq", { query: "drone", lang: "en" }],
  ...LANGS.map((lang) => ["get_crowd_calendar", { month: "2026-12", lang }] as [string, Record<string, unknown>]),
  ...LANGS.map((lang) => ["get_park_news", { lang }] as [string, Record<string, unknown>]),
  ...LANGS.map((lang) => ["get_ops_forecast", { date: T, lang }] as [string, Record<string, unknown>]),
  ["get_ops_forecast", { date: T, lang: "en", overflow_lead_min: 90, extra_staff_per_venue: 3 }],
  ...LANGS.map((lang) => ["get_data_quality_report", { lang }] as [string, Record<string, unknown>]),
];

/** 키 순서를 고정해 직렬화(비교가 순서에 흔들리지 않게). 생성 시각 스탬프(fetchedAt·generatedAt·observedAt)는 실행할 때마다 달라지는 실시간 값이라 가린다 */
const STAMP_KEYS = new Set(["fetchedAt", "generatedAt", "observedAt"]);
const stable = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(stable)
    : v && typeof v === "object"
      ? Object.fromEntries(
          Object.keys(v as object)
            .sort()
            .map((k) => [k, STAMP_KEYS.has(k) && typeof (v as Record<string, unknown>)[k] === "string" ? "<timestamp>" : stable((v as Record<string, unknown>)[k])]),
        )
      : v;

/** TMAP 저장본 값이 응답에 들어가는 도구(대체 파일에서 실제로 달라진 호출로 확인: 10건) */
const TMAP_TOOLS = new Set(["plan_trip_home", "get_station_access"]);

async function main() {
  const { callTool, TOOLS } = await import("../lib/tools");
  const { venueAccessIsStub } = await import("../lib/data/venueAccess");
  if (venueAccessIsStub && !process.argv.includes("--check")) throw new Error("TMAP 저장본 없음(비공개) — 대체 파일로는 골든을 저장하지 않는다");
  const names = new Set(TOOLS.map((t) => t.name));
  const covered = new Set(CALLS.map(([n]) => n));
  const missing = [...names].filter((n) => !covered.has(n));
  if (missing.length) throw new Error(`골든 호출에 빠진 도구: ${missing.join(", ")}`);
  const out: Record<string, unknown> = {};
  for (const [name, args] of CALLS) {
    const key = `${name} ${JSON.stringify(args)}`;
    try {
      const r = await callTool(name, args);
      out[key] = stable({ summary: r.summary, data: r.data, sources: r.sources, card: r.card });
    } catch (e) {
      out[key] = { error: e instanceof Error ? e.message : String(e) };
    }
  }
  const text = JSON.stringify(out, null, 1) + "\n";
  if (process.argv.includes("--check")) {
    if (!existsSync(OUT)) throw new Error(`${OUT} 없음 — 먼저 저장하라`);
    const saved = JSON.parse(readFileSync(OUT, "utf8")) as Record<string, unknown>;
    const now = JSON.parse(text) as Record<string, unknown>;
    const all = [...new Set([...Object.keys(saved), ...Object.keys(now)])];
    const skipped = venueAccessIsStub ? all.filter((k) => TMAP_TOOLS.has(k.split(" ")[0])) : [];
    if (skipped.length) console.log(`TMAP 저장본 없음(비공개) → ${[...TMAP_TOOLS].join("·")} ${skipped.length}건 건너뜀`);
    const keys = all.filter((k) => !skipped.includes(k));
    const diff = keys.filter((k) => JSON.stringify(saved[k]) !== JSON.stringify(now[k]));
    if (diff.length) {
      console.error(`도구 응답이 골든 파일과 다름: ${diff.length}건`);
      for (const k of diff) console.error("  -", k);
      process.exit(1);
    }
    console.log(`도구 응답 ${keys.length}건 모두 골든 파일과 같음 (${TOOLS.length}종${skipped.length ? `, ${skipped.length}건 건너뜀` : ""})`);
    return;
  }
  mkdirSync("eval/golden", { recursive: true });
  writeFileSync(OUT, text);
  console.log(`→ ${OUT} (${Object.keys(out).length}건, 도구 ${TOOLS.length}종)`);
}
void main().then(() => process.exit(process.exitCode ?? 0));
