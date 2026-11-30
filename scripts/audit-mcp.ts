/**
 * MCP 엔드포인트 점검(최종 점검 2-3). 공식 SDK 클라이언트와 원시 HTTP 로 확인한다.
 *  initialize · tools/list · 입력 스키마가 JSON Schema 로 유효한가(Ajv) · 도구 16종 호출 · 잘못된 인자 오류 응답 · 없는 도구 ·
 *  CORS(OPTIONS·응답 헤더) · 읽기 전용 표시(annotations.readOnlyHint) · Streamable HTTP 응답 헤더·상태
 * 사용: BASE_URL=http://localhost:3101 npx tsx scripts/audit-mcp.ts     (배포본은 TMAP 을 부르지 않는 도구만 — 도구 응답은 저장본·실시간 공공데이터)
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import Ajv from "ajv";

const BASE = process.env.BASE_URL ?? "http://localhost:3101";
const URL_ = `${BASE}/api/mcp`;
const bad: string[] = [];
const ok = (c: boolean, m: string) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) bad.push(m); };

const ARGS: Record<string, Record<string, unknown>> = {
  get_events: { lang: "en" }, get_parking_status: { lang: "ko" }, predict_exit_wait: { venue: "kspodome", lang: "ja" }, plan_trip_home: { venue: "kspodome", lang: "zh" },
  get_station_access: { venue: "olympichall", lang: "en" }, get_weather: { lang: "ko" }, search_lost_items: { query: "wallet", lang: "en" }, find_facilities: { type: "화장실", lang: "ja" },
  suggest_park_course: { minutes: 45, lang: "zh" }, get_local_sports: { type: "pool", lang: "en" }, get_notices: { limit: 3, lang: "ko" }, search_faq: { query: "주차 요금", lang: "ko" },
  get_crowd_calendar: { month: "2026-12", lang: "en" }, get_park_news: { lang: "ja" }, get_ops_forecast: { date: "2026-12-05", lang: "en" }, get_data_quality_report: { lang: "ko" },
};

async function raw(body: unknown, headers: Record<string, string> = {}) {
  const r = await fetch(URL_, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
  const text = await r.text();
  let json: unknown = null;
  try { json = JSON.parse(text); } catch { /* SSE 등 */ }
  return { status: r.status, headers: r.headers, text, json: json as { result?: unknown; error?: { code: number; message: string } } | null };
}

async function main() {
  // 원시 HTTP: initialize
  const init = await raw({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "audit", version: "1" } } });
  const ir = init.json?.result as { protocolVersion?: string; serverInfo?: { name: string; version: string }; capabilities?: { tools?: unknown }; instructions?: string } | undefined;
  ok(init.status === 200 && !!ir?.serverInfo?.name, `initialize 200 · serverInfo ${ir?.serverInfo?.name} ${ir?.serverInfo?.version} · protocol ${ir?.protocolVersion}`);
  ok(!!ir?.capabilities?.tools, "capabilities.tools 있음");
  ok((ir?.instructions ?? "").length > 50, `instructions ${(ir?.instructions ?? "").length}자(출처 표기 지침)`);
  ok((init.headers.get("content-type") ?? "").includes("application/json"), `응답 Content-Type ${init.headers.get("content-type")}`);
  ok(init.headers.get("access-control-allow-origin") === "*", "응답에 CORS 헤더(Access-Control-Allow-Origin: *)");
  // OPTIONS
  const opt = await fetch(URL_, { method: "OPTIONS", headers: { Origin: "https://example.com", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type, mcp-protocol-version" } });
  ok(opt.status === 204 && (opt.headers.get("access-control-allow-methods") ?? "").includes("POST") && (opt.headers.get("access-control-allow-headers") ?? "").toLowerCase().includes("mcp-protocol-version"), `OPTIONS ${opt.status} · methods ${opt.headers.get("access-control-allow-methods")} · headers 에 Mcp-Protocol-Version`);
  // GET(브라우저): 안내 JSON
  const g = await fetch(URL_);
  ok(g.status === 200 && ((await g.json()) as { transport?: string }).transport === "streamable-http", "GET(브라우저) → 안내 JSON");
  // 규격 오류: 깨진 JSON, 모르는 메서드, Accept 없음
  const broken = await raw("{not json");
  ok(broken.status === 400 && broken.json?.error?.code === -32700, `깨진 JSON → ${broken.status} code ${broken.json?.error?.code}`);
  const unk = await raw({ jsonrpc: "2.0", id: 2, method: "nope/nope" });
  ok(unk.json?.error?.code === -32601, `모르는 메서드 → code ${unk.json?.error?.code}`);
  const noAccept = await fetch(URL_, { method: "POST", headers: { "Content-Type": "application/json", Accept: "text/html" }, body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/list" }) });
  ok(noAccept.status === 406, `Accept 가 맞지 않으면 ${noAccept.status}(406 기대)`);
  // 쓰기 시도: MCP 로 할 수 있는 건 도구 호출뿐 — DELETE(세션 종료)는 상태 없는 서버라 무해해야 한다
  const del = await fetch(URL_, { method: "DELETE", headers: { Accept: "application/json, text/event-stream" } });
  ok([200, 204, 400, 405].includes(del.status), `DELETE → ${del.status}(세션 없는 서버)`);

  // SDK 클라이언트
  const mcp = new Client({ name: "olpark-audit", version: "1.0.0" });
  await mcp.connect(new StreamableHTTPClientTransport(new URL(URL_)));
  const { tools } = await mcp.listTools();
  ok(tools.length === 16, `tools/list ${tools.length}종`);
  const ajv = new Ajv(); // 스키마가 컴파일되면 유효한 JSON Schema
  let schemaBad = 0, notReadOnly = 0, noDesc = 0;
  for (const t of tools) {
    try { ajv.compile(t.inputSchema as object); } catch (e) { schemaBad++; console.log("   스키마 오류", t.name, String(e).slice(0, 100)); }
    if ((t.inputSchema as { type?: string }).type !== "object") schemaBad++;
    if (t.annotations?.readOnlyHint !== true) notReadOnly++;
    if (!(t.description ?? "").trim()) noDesc++;
  }
  ok(schemaBad === 0, `입력 스키마 16종 모두 유효한 JSON Schema(type object)`);
  ok(notReadOnly === 0, `읽기 전용 표시(annotations.readOnlyHint=true) — 아닌 도구 ${notReadOnly}종`);
  ok(noDesc === 0, "도구 설명 모두 있음");
  ok(Object.keys(ARGS).every((n) => tools.some((t) => t.name === n)) && tools.every((t) => ARGS[t.name]), "점검 인자 목록과 도구 목록 일치");
  let callBad = 0, noSource = 0;
  for (const t of tools) {
    if (process.env.SKIP_TOOLS?.split(",").includes(t.name)) continue;
    const r = await mcp.callTool({ name: t.name, arguments: ARGS[t.name] });
    const text = (r.content as { type: string; text?: string }[]).filter((c) => c.type === "text").map((c) => c.text).join("\n");
    if (r.isError || !text.trim()) { callBad++; console.log("   호출 실패", t.name, text.slice(0, 120)); }
    if (!/출처|Source|出典|来源/.test(text) && t.name !== "get_data_quality_report") { noSource++; console.log("   출처 줄 없음", t.name, text.slice(-120)); }
  }
  ok(callBad === 0, `도구 16종 호출 성공(오류 ${callBad})`);
  ok(noSource === 0, `응답에 출처 줄(없는 도구 ${noSource})`);
  // 잘못된 인자·없는 도구
  const e1 = await mcp.callTool({ name: "get_crowd_calendar", arguments: { month: "2026-13", lang: "ko" } }).catch((e) => ({ thrown: String(e) }));
  const e1txt: string = "thrown" in e1 ? String(e1.thrown) : ((e1.content as { text?: string }[])[0]?.text ?? "");
  ok(("thrown" in e1 || e1.isError === true) && /month|YYYY-MM/.test(e1txt), `잘못된 인자(month 2026-13) → 오류 응답: ${e1txt.replace(/\s+/g, " ").slice(0, 110)}`);
  const e2 = await mcp.callTool({ name: "get_notices", arguments: { limit: "많이" } }).catch((e) => ({ thrown: String(e) }));
  ok("thrown" in e2 || e2.isError === true, "잘못된 형(limit 문자열) → 오류 응답");
  const e3 = await mcp.callTool({ name: "delete_everything", arguments: {} }).catch((e) => ({ thrown: String(e) }));
  ok("thrown" in e3 || e3.isError === true, "없는 도구 → 오류 응답");
  await mcp.close();
  console.log(bad.length ? `\n문제 ${bad.length}건` : "\nMCP 점검 모두 통과");
  process.exit(bad.length ? 1 : 0);
}
void main();
