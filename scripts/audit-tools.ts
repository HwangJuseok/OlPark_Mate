/**
 * 도구 16종 × 4개 언어 × (정상 + 경계 인자) 전수 점검(최종 점검 2-3). 저장본만(OLPARK_OFFLINE=1), '지금' 고정 → 재현 가능.
 * 확인: 예외 없이 답하는가(잘못된 인자는 zod 검증 오류로) · summary 가 비지 않는가 · sources 가 있는가 · mode 값이 live/file/fixture 인가 ·
 *       ko 가 아닌 언어의 summary 에 한글이 얼마나 남는가(자유 텍스트 데이터 포함 — 사람이 훑어볼 목록을 낸다)
 * 사용: npx tsx --conditions=react-server scripts/audit-tools.ts [out.md]
 */
import { writeFileSync } from "node:fs";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW ||= "2026-11-30T15:00:00+09:00";
const LANGS = ["ko", "en", "ja", "zh"] as const;
const T = "2026-11-30";
const LONG = "지갑 ".repeat(1500);

type Case = [label: string, args: Record<string, unknown>];
const CASES: Record<string, { normal: Case[]; edge: Case[] }> = {
  get_events: { normal: [["오늘", { date_from: T, date_to: T }], ["12월", { date_from: "2026-12-01", date_to: "2026-12-31" }]], edge: [["잘못된 날짜", { date_from: "2026-13-45", date_to: "2026-13-46" }], ["먼 미래", { date_from: "2099-01-01", date_to: "2099-01-31" }], ["과거", { date_from: "2001-01-01", date_to: "2001-01-31" }], ["거꾸로", { date_from: "2026-12-31", date_to: "2026-12-01" }], ["인자 없음", {}]] },
  get_parking_status: { normal: [["기본", {}]], edge: [["모르는 인자", { foo: "bar" }]] },
  predict_exit_wait: { normal: [["KSPO DOME", { venue: "kspodome", event_date: T, minutes_after_end: 0 }], ["25분 뒤", { venue: "olympichall", event_date: T, minutes_after_end: 25 }]], edge: [["없는 공연장", { venue: "nowhere", event_date: T }], ["잘못된 날짜", { venue: "kspodome", event_date: "어제" }], ["음수 분", { venue: "kspodome", event_date: T, minutes_after_end: -30 }], ["아주 큰 분", { venue: "kspodome", event_date: T, minutes_after_end: 99999 }], ["먼 미래", { venue: "kspodome", event_date: "2099-12-31" }], ["인자 없음", {}]] },
  plan_trip_home: { normal: [["기본", { venue: "kspodome", event_date: T }], ["지하철", { venue: "olympichall", event_date: T, mode: "subway" }]], edge: [["없는 공연장", { venue: "nowhere" }], ["잘못된 mode", { venue: "kspodome", mode: "rocket" }], ["인자 없음", {}]] },
  get_station_access: { normal: [["올림픽홀", { venue: "olympichall" }], ["아레나", { venue: "arena" }]], edge: [["없는 공연장", { venue: "nowhere" }], ["빈 값", { venue: "" }], ["인자 없음", {}]] },
  get_weather: { normal: [["오늘", { date: T }], ["내일", { date: "2026-12-01" }]], edge: [["잘못된 날짜", { date: "2026-02-31" }], ["먼 미래", { date: "2099-01-01" }], ["과거", { date: "2001-01-01" }], ["인자 없음", {}]] },
  search_lost_items: { normal: [["휴대폰", { query: "휴대폰" }], ["wallet", { query: "wallet" }]], edge: [["빈 검색어", { query: "" }], ["아주 긴 검색어", { query: LONG }], ["이모지", { query: "🎒👛" }], ["먼 미래 날짜", { query: "지갑", date_from: "2099-01-01" }], ["잘못된 날짜", { query: "지갑", date_from: "2026-99-99" }], ["인자 없음", {}]] },
  find_facilities: { normal: [["화장실", { type: "화장실", near: "KSPO DOME" }], ["흡연구역", { type: "흡연구역", near: "KSPO DOME" }]], edge: [["없는 시설", { type: "우주정거장" }], ["없는 장소", { type: "화장실", near: "달나라" }], ["빈 값", { type: "" }], ["인자 없음", {}]] },
  suggest_park_course: { normal: [["45분", { minutes: 45 }]], edge: [["0분", { minutes: 0 }], ["음수", { minutes: -10 }], ["아주 김", { minutes: 100000 }], ["문자", { minutes: "많이" }], ["인자 없음", {}]] },
  get_local_sports: { normal: [["수영", { type: "pool", query: "아쿠아로빅 토" }], ["센터", { type: "center" }], ["근처", { type: "nearby" }]], edge: [["없는 종류", { type: "curling" }], ["긴 검색어", { type: "pool", query: LONG }], ["인자 없음", {}]] },
  get_notices: { normal: [["5건", { limit: 5 }]], edge: [["0건", { limit: 0 }], ["음수", { limit: -1 }], ["아주 많이", { limit: 100000 }], ["인자 없음", {}]] },
  search_faq: { normal: [["주차 요금", { query: "주차 요금" }], ["drone", { query: "drone" }]], edge: [["빈 검색어", { query: "" }], ["이모지", { query: "🚗" }], ["긴 검색어", { query: LONG }], ["인자 없음", {}]] },
  get_crowd_calendar: { normal: [["12월", { month: "2026-12" }]], edge: [["13월", { month: "2026-13" }], ["과거", { month: "1999-01" }], ["먼 미래", { month: "2099-12" }], ["형식 오류", { month: "12월" }], ["인자 없음", {}]] },
  get_park_news: { normal: [["기본", {}]], edge: [["모르는 인자", { limit: -5 }]] },
  get_ops_forecast: { normal: [["오늘", { date: T }], ["규칙 바꿈", { date: T, overflow_lead_min: 90, extra_staff_per_venue: 3 }]], edge: [["잘못된 날짜", { date: "2026-00-00" }], ["먼 미래", { date: "2099-06-01" }], ["과거", { date: "2001-06-01" }], ["규칙 음수", { date: T, overflow_lead_min: -5, extra_staff_per_venue: -1 }], ["인자 없음", {}]] },
  get_data_quality_report: { normal: [["기본", {}]], edge: [] },
};

const hangul = (s: string) => (s.match(/[가-힣]/g) ?? []).length;
type Row = { tool: string; kind: string; label: string; lang: string; outcome: string; note: string; summary: string };

async function main() {
  const { callTool, TOOLS } = await import("../lib/tools");
  const names = TOOLS.map((t) => t.name);
  const missing = names.filter((n) => !CASES[n]);
  if (missing.length) throw new Error(`점검 목록에 없는 도구: ${missing.join(", ")}`);
  const rows: Row[] = [];
  const problems: string[] = [];
  for (const tool of names) for (const kind of ["normal", "edge"] as const) for (const [label, args] of CASES[tool][kind]) for (const lang of LANGS) {
    let outcome = "ok", note = "", summary = "";
    try {
      const r = await callTool(tool, { ...args, lang });
      summary = String(r.summary ?? "");
      const modes = (r.sources ?? []).map((s: { mode: string }) => s.mode);
      if (!summary.trim()) { outcome = "빈 summary"; problems.push(`${tool} ${label} ${lang}: 빈 summary`); }
      if (!(r.sources ?? []).length) { note += "sources 없음 "; if (tool !== "get_data_quality_report") problems.push(`${tool} ${label} ${lang}: sources 없음`); }
      if (modes.some((m: string) => !["live", "file", "fixture"].includes(m))) problems.push(`${tool} ${label} ${lang}: mode 값 이상 ${modes.join(",")}`);
      if (/undefined|NaN|\[object Object\]|null/.test(summary)) { note += "summary 에 undefined/NaN/null "; problems.push(`${tool} ${label} ${lang}: summary 에 undefined/NaN/null → ${summary.slice(0, 120)}`); }
      if (lang !== "ko") note += `한글 ${hangul(summary)}자 `;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const zod = e instanceof Error && (e.name === "ZodError" || e.constructor.name === "ZodError" || /^\s*\[\s*\{[\s\S]*"code":/.test(msg)); // zod 검증 오류만 '검증 오류'로 — "Invalid time value" 같은 런타임 예외는 예외로 센다
      outcome = zod ? "검증 오류(400)" : "예외";
      note = msg.replace(/\s+/g, " ").slice(0, 140);
      if (!zod) problems.push(`${tool} ${label} ${lang}: 예외 ${note}`);
      if (kind === "normal") problems.push(`${tool} ${label} ${lang}: 정상 인자인데 실패 ${note}`);
    }
    rows.push({ tool, kind, label, lang, outcome, note: note.trim(), summary: summary.replace(/\s+/g, " ").slice(0, 200) });
  }
  const md = ["# 도구 전수 점검 (scripts/audit-tools.ts)", "", `호출 ${rows.length}건 · 문제 ${problems.length}건`, "", "| 도구 | 종류 | 경우 | 언어 | 결과 | 메모 | summary(앞 200자) |", "|---|---|---|---|---|---|---|", ...rows.map((r) => `| ${r.tool} | ${r.kind} | ${r.label} | ${r.lang} | ${r.outcome} | ${r.note.replace(/\|/g, "/")} | ${r.summary.replace(/\|/g, "/")} |`), "", "## 문제", ...problems.map((p) => `- ${p}`)].join("\n");
  if (process.argv[2]) writeFileSync(process.argv[2], md + "\n");
  const by: Record<string, number> = {};
  for (const r of rows) by[r.outcome] = (by[r.outcome] ?? 0) + 1;
  console.log(`호출 ${rows.length}건:`, JSON.stringify(by));
  console.log(`문제 ${problems.length}건`);
  for (const p of problems.slice(0, 60)) console.log(" -", p);
}
void main().then(() => process.exit(0));
