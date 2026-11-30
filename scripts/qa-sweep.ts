/**
 * 사이트 전체 기능 점검(D-075). 화면·API·챗봇을 한 번에 훑어 발견 표(markdown)와 JSON 을 남긴다. 디자인 판단은 하지 않는다.
 *  - 화면: 주요 경로 전부 × 언어(ko·en·ja·zh) × 폭(390·1280), 다크·고대비·글자 크게는 ko 390 에서 각 1회(대표 6화면)
 *  - 기록: 콘솔 오류, 실패 요청(4xx·5xx·실패), 화면 오류 문구, 번역 키 노출, 비한국어 화면의 한글(내비·버튼·제목), 깨진 이미지, 가로 넘침,
 *          눌러도 변화 없는 버튼(ko 1280·en 390 에서만 전부 눌러 봄), 내부 링크 응답 코드, 외부 링크 주소 형식
 *  - API: /api/tools/<name>(정상 1 + 경계 1), /api/mcp(initialize·tools/list·도구별 1회), /api/data/<key>, /api/route-map(+osm)
 *  - 챗봇: 4개 언어 × 대표 질문 5개(holdout 문항 아님)
 *  TMAP: 출차 예보 화면 방문마다 서버가 TMAP 을 부를 수 있어(인스턴스당 10분 캐시) 로컬은 TMAP_APP_KEY 없이 띄우고, 배포본 방문 수를 기록한다.
 * 사용: BASE_URL=http://localhost:3101 npx tsx scripts/qa-sweep.ts [--out docs/qa-sweep.md] [--quick]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, type BrowserContext, type Page } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3101";
const HOST = new URL(BASE).hostname;
const OUT = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : `screenshots/_tmp/qa/${HOST}.md`;
const QUICK = process.argv.includes("--quick");
/** --only chat: 챗봇만. 챗봇은 IP 당 분당 8회 제한(lib/chat/guard.ts)이 있어 질문 사이를 8초 띄운다(제한에 걸린 429는 버그가 아니라 보호 동작) */
const ONLY = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : "";
const CHAT_PACE_MS = 8000;
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const month = today.slice(0, 7);
const nextMonth = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)).toISOString().slice(0, 7);
const EVENTS = ["PF307297", "PF307629", "PF307132", "PF307586", "PF305700"]; // KSPO DOME·아레나·올림픽홀·우리금융아트홀·뮤즈라이브
const LOCAL_TABS = ["skating", "tennis", "pool", "center", "soccer", "library", "nearby"];
const PAGES: string[] = [
  "/", "/chat", "/exit?venue=kspodome", "/exit?venue=olympichall", "/exit?venue=arena",
  "/calendar", `/calendar?month=${nextMonth}`, `/calendar?month=${month}&day=${today}`,
  "/seats?venue=kspodome", "/seats?venue=olympichall", "/seats?venue=arena",
  "/lost", "/lost?q=wallet", ...LOCAL_TABS.map((t) => `/local?tab=${t}`), "/local?tab=pool&q=%EC%88%98%EC%98%81",
  ...EVENTS.map((e) => `/events/${e}`), "/more", "/developers", "/admin", "/no-such-page",
];
const MAJOR = new Set(["/", "/chat", "/exit?venue=kspodome", "/calendar", "/seats?venue=kspodome", "/lost?q=wallet", "/local?tab=pool", `/events/${EVENTS[0]}`, "/more", "/developers"]);
const LANGS = ["ko", "en", "ja", "zh"] as const;
const ERR_RE = /못했어요|오류가|\berror\b|\bfailed\b|\bundefined\b|\bNaN\b|\bnull\b|\[object Object\]/i;
const KEY_RE = /\b(?:home|nav|a11y|chat|exit|calendar|lost|local|admin|developers|more|event|seats|myshow|access|journey|common)\.[a-zA-Z][\w]*(?:\.[\w]+)+\b/;
const HANGUL = /[가-힣]/;

type Finding = { where: string; kind: string; detail: string };
const findings: Finding[] = [];
const add = (where: string, kind: string, detail: string) => findings.push({ where, kind, detail: detail.replace(/\s+/g, " ").slice(0, 220) });
let routeMapTmap = 0;

async function ctxFor(b: Awaited<ReturnType<typeof chromium.launch>>, lang: string, w: number, extra: Record<string, string> = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, isMobile: w < 500, hasTouch: w < 500, locale: lang });
  await ctx.addCookies([{ name: "olpark_locale", value: lang, domain: HOST, path: "/" }, ...Object.entries(extra).map(([name, value]) => ({ name, value, domain: HOST, path: "/" }))]);
  return ctx;
}

function wire(page: Page, where: () => string) {
  page.on("console", (m) => { if (m.type() === "error") add(where(), "콘솔 오류", m.text()); });
  page.on("pageerror", (e) => add(where(), "페이지 오류", e.message));
  page.on("requestfailed", (r) => { if (!/tile\.openstreetmap|_next\/image/.test(r.url())) add(where(), "요청 실패", `${r.url().slice(0, 120)} ${r.failure()?.errorText}`); });
  page.on("response", async (r) => {
    const u = r.url();
    if (r.status() >= 400 && !/_next\/image|favicon|tile\.openstreetmap/.test(u) && !where().includes("/no-such-page")) add(where(), `응답 ${r.status()}`, u.slice(0, 140));
    if (u.includes("/api/route-map") && !u.includes("/osm")) { try { const j = await r.json(); if (j.source === "tmap") routeMapTmap++; } catch { /* ignore */ } }
  });
}

async function checkPage(page: Page, path: string, lang: string, w: number, tag: string) {
  const where = `${tag} ${lang} ${w} ${path}`;
  const res = await page.goto(BASE + path, { waitUntil: "load", timeout: 60000 }).catch((e) => { add(where, "이동 실패", String(e).slice(0, 120)); return null; });
  if (!res) return;
  if (path !== "/no-such-page" && res.status() >= 400) add(where, `문서 ${res.status()}`, path);
  await page.waitForTimeout(QUICK ? 1200 : 2500);
  if (path.startsWith("/seats")) {
    const load = page.locator("button", { hasText: /3D|불러오기|Load|読み込|加载/ }).first();
    if (await load.count()) { await load.click().catch(() => {}); await page.waitForTimeout(6000); }
  }
  const text = await page.locator("main").innerText().catch(() => "");
  const errHit = text.match(ERR_RE);
  if (errHit && path !== "/no-such-page" && !/^\/developers/.test(path)) add(where, "오류 문구", `"${errHit[0]}" … ${text.slice(Math.max(0, (errHit.index ?? 0) - 40), (errHit.index ?? 0) + 60)}`);
  const keyHit = text.match(KEY_RE);
  if (keyHit) add(where, "번역 키 노출", keyHit[0]);
  if (lang !== "ko") {
    const ui = await page.locator("nav a, nav button, button, h1, h2, label").evaluateAll((els) => els.map((e) => e.textContent?.trim() ?? "").filter(Boolean));
    const ko = ui.filter((t) => HANGUL.test(t) && !/KSPO|DOME|\(.*\)/.test(t));
    if (ko.length) add(where, "언어 섞임(한글)", ko.slice(0, 4).join(" | "));
  }
  const broken = await page.locator("img").evaluateAll((imgs) => imgs.filter((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth === 0 && (i as HTMLImageElement).getAttribute("src")).map((i) => (i as HTMLImageElement).getAttribute("src")!.slice(0, 100)));
  if (broken.length) add(where, "깨진 이미지", broken.slice(0, 3).join(" | "));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) add(where, "가로 넘침", `${overflow}px`);
  const empty = await page.locator("section.card, .card").evaluateAll((cs) => cs.filter((c) => (c.textContent?.trim().length ?? 0) < 2 && !c.querySelector("img,svg,canvas")).length);
  if (empty) add(where, "빈 카드", `${empty}개`);
  // 링크 주소: 내부는 HEAD, 외부는 형식만
  const hrefs = await page.locator("main a[href]").evaluateAll((as) => [...new Set(as.map((a) => (a as HTMLAnchorElement).getAttribute("href") ?? ""))]);
  for (const h of hrefs.slice(0, 40)) {
    if (/^(mailto:|tel:|#)/.test(h)) continue;
    if (/^https?:\/\//.test(h)) { try { new URL(h); } catch { add(where, "외부 링크 형식", h); } continue; }
    if (h.startsWith("/") && !h.startsWith("/api/") && tag === "clicks") { const r = await page.request.get(BASE + h, { maxRedirects: 2 }).catch(() => null); if (!r || r.status() >= 400) add(where, "내부 링크 응답", `${h} → ${r?.status() ?? "실패"}`); }
  }
}

/** 모든 버튼을 눌러 보고 아무 변화가 없으면 기록(폼 제출·외부 이동 버튼 제외) */
async function clickAll(page: Page, where: string) {
  const n = await page.locator("button:visible").count();
  for (let i = 0; i < Math.min(n, 60); i++) {
    const btn = page.locator("button:visible").nth(i);
    const label = (await btn.textContent().catch(() => ""))?.trim().slice(0, 30) || (await btn.getAttribute("aria-label").catch(() => "")) || `#${i}`;
    const type = await btn.getAttribute("type").catch(() => null);
    if (type === "submit") continue;
    const before = await page.evaluate(() => `${location.href}|${document.body.innerHTML.length}|${document.querySelectorAll("[aria-pressed=true],[aria-checked=true],[aria-expanded=true],dialog[open],details[open]").length}`);
    await btn.click({ timeout: 3000, force: true }).catch((e) => add(where, "클릭 실패", `${label}: ${String(e).slice(0, 60)}`));
    await page.waitForTimeout(400);
    const after = await page.evaluate(() => `${location.href}|${document.body.innerHTML.length}|${document.querySelectorAll("[aria-pressed=true],[aria-checked=true],[aria-expanded=true],dialog[open],details[open]").length}`);
    if (before === after) add(where, "눌러도 변화 없음", label);
    await page.keyboard.press("Escape").catch(() => {});
    if (!page.url().startsWith(BASE + where.split(" ").pop()!.split("?")[0])) { await page.goBack({ waitUntil: "load" }).catch(() => {}); await page.waitForTimeout(500); }
  }
}

async function apiChecks(ctx: BrowserContext) {
  const rq = ctx.request;
  const t0 = Date.now();
  const call = async (label: string, method: "GET" | "POST", url: string, body?: unknown) => {
    const s = Date.now();
    const r = method === "GET" ? await rq.get(BASE + url, { timeout: 60000 }).catch(() => null) : await rq.post(BASE + url, { data: body, timeout: 60000, headers: { "content-type": "application/json", accept: "application/json, text/event-stream" } }).catch(() => null);
    const ms = Date.now() - s;
    if (!r) { add(label, "API 응답 없음", url); return null; }
    let j: Record<string, unknown> | null = null;
    try { j = JSON.parse(await r.text()); } catch { j = null; }
    if (r.status() >= 400) add(label, `API ${r.status()}`, `${url} ${JSON.stringify(j).slice(0, 100)}`);
    if (ms > 8000) add(label, "API 느림", `${url} ${ms}ms`);
    return j;
  };
  const tools: [string, Record<string, unknown>, Record<string, unknown>][] = [
    ["get_events", { date_from: today, date_to: today, lang: "ko" }, { date_from: "2027-13-40", date_to: "", lang: "en" }],
    ["get_parking_status", { lang: "en" }, { lang: "xx" }],
    ["predict_exit_wait", { venue: "kspodome", event_date: today, minutes_after_end: 0, lang: "ko" }, { venue: "no-such-venue", event_date: "bad", minutes_after_end: -5, lang: "ja" }],
    ["plan_trip_home", { venue: "olympichall", lang: "zh" }, { venue: "", lang: "ko" }],
    ["get_station_access", { venue: "arena", lang: "ja" }, { venue: "nowhere", lang: "en" }],
    ["get_weather", { date: today, lang: "ko" }, { date: "yesterday", lang: "en" }],
    ["get_crowd_calendar", { month, lang: "en" }, { month: "2026-99", lang: "ko" }],
    ["search_lost_items", { query: "지갑", lang: "ko" }, { query: "", date_from: "2099-01-01", lang: "en" }],
    ["search_faq", { query: "주차 요금", lang: "ko" }, { query: "", lang: "zh" }],
    ["get_notices", { limit: 3, lang: "ko" }, { limit: -1, lang: "ja" }],
    ["get_park_news", { lang: "en" }, { lang: "" }],
    ["suggest_park_course", { minutes: 45, lang: "ko" }, { minutes: 0, lang: "en" }],
    ["get_local_sports", { type: "pool", query: "수영", lang: "ko" }, { type: "bogus", lang: "en" }],
    ["find_facilities", { type: "화장실", near: "KSPO DOME", lang: "ko" }, { type: "", near: "", lang: "zh" }],
    ["get_ops_forecast", { date: today, lang: "ko" }, { date: "2020-02-30", lang: "en" }],
    ["get_data_quality_report", { lang: "ko" }, { lang: "en" }],
  ];
  for (const [name, ok, edge] of tools) {
    const a = await call(`API tools/${name} 정상`, "POST", `/api/tools/${name}`, ok);
    if (a && !("summary" in a) && !("error" in a)) add(`API tools/${name}`, "응답 형식", JSON.stringify(a).slice(0, 80));
    if (a && typeof a.summary === "string" && !(a as { sources?: unknown[] }).sources?.length) add(`API tools/${name}`, "출처 누락", a.summary.slice(0, 60));
    const e = await call(`API tools/${name} 경계`, "POST", `/api/tools/${name}`, edge);
    if (e && !("summary" in e) && !("error" in e)) add(`API tools/${name} 경계`, "응답 형식", JSON.stringify(e).slice(0, 80));
  }
  const init = await call("API mcp initialize", "POST", "/api/mcp", { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "qa-sweep", version: "1" } } });
  if (!init || !("result" in init)) add("API mcp initialize", "MCP 응답 형식", JSON.stringify(init).slice(0, 100));
  const list = await call("API mcp tools/list", "POST", "/api/mcp", { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
  const names = ((list as { result?: { tools?: { name: string }[] } } | null)?.result?.tools ?? []).map((t) => t.name);
  if (names.length !== 16) add("API mcp tools/list", "도구 수", `${names.length}개`);
  for (const [name, ok] of tools) {
    const r = await call(`API mcp ${name}`, "POST", "/api/mcp", { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name, arguments: ok } });
    const content = (r as { result?: { content?: unknown[]; isError?: boolean } } | null)?.result;
    if (!content || !content.content?.length || content.isError) add(`API mcp ${name}`, "MCP 도구 오류", JSON.stringify(r).slice(0, 100));
  }
  for (const k of ["events", "parkingLive", "notices", "faq", "facilities"]) {
    const d = await call(`API data/${k}`, "GET", `/api/data/${k}?limit=3`);
    if (d && !("count" in d)) add(`API data/${k}`, "응답 형식", JSON.stringify(d).slice(0, 80));
  }
  const osm = await call("API route-map/osm", "GET", "/api/route-map/osm?venue=kspodome&station=%EC%98%AC%EB%A6%BC%ED%94%BD%EA%B3%B5%EC%9B%90&kind=normal");
  if (!osm || !((osm as { features?: unknown[] }).features?.length)) add("API route-map/osm", "OSM 경로 없음", JSON.stringify(osm).slice(0, 80));
  const rm = await call("API route-map", "POST", "/api/route-map", { from: { lat: 37.5162, lon: 127.1307 }, to: { lat: 37.5192, lon: 127.1274 }, stepFree: false });
  if (rm && (rm as { source?: string }).source === "tmap") routeMapTmap++;
  if (!rm || !["tmap", "osm"].includes(String((rm as { source?: string }).source))) add("API route-map", "응답 형식", JSON.stringify(rm).slice(0, 80));
  add("API", "소요", `${Math.round((Date.now() - t0) / 1000)}초`);
}

async function chatChecks(ctx: BrowserContext) {
  const Q: Record<string, string[]> = {
    ko: ["오늘 공연 뭐 있어?", "지금 주차 혼잡해?", "공연 끝나고 차로 가면 얼마나 기다려?", "내일 날씨 어때?", "지갑을 잃어버렸어요"],
    en: ["What's on today?", "Is parking busy now?", "How long is the wait to drive out after a concert?", "What's the weather tomorrow?", "I lost my wallet"],
    ja: ["今日の公演は？", "今、駐車場は混んでいますか？", "公演後に車で出るとどのくらい待ちますか？", "明日の天気は？", "財布をなくしました"],
    zh: ["今天有什么演出？", "现在停车场拥挤吗？", "演出结束后开车离场要等多久？", "明天天气怎么样？", "我丢了钱包"],
  };
  for (const lang of LANGS) for (const q of Q[lang]) {
    await new Promise((r) => setTimeout(r, CHAT_PACE_MS));
    const s = Date.now();
    const r = await ctx.request.post(BASE + "/api/chat", { data: { messages: [{ role: "user", content: q }], lang }, timeout: 60000 }).catch(() => null);
    const where = `챗봇 ${lang} "${q}"`;
    if (!r) { add(where, "응답 없음", ""); continue; }
    let j: { text?: string; answer?: string; content?: string; sources?: unknown[]; cards?: unknown[]; error?: string } = {};
    try { j = await r.json(); } catch { add(where, "JSON 아님", String(r.status())); continue; }
    const text = j.text ?? j.answer ?? j.content ?? "";
    if (r.status() >= 400 || j.error) add(where, `오류 ${r.status()}`, String(j.error ?? "").slice(0, 80));
    if (!text.trim()) add(where, "빈 답", JSON.stringify(j).slice(0, 80));
    if (!(j.sources?.length) && !/출처|Source|出典|来源/.test(text)) add(where, "출처 누락", text.slice(0, 60));
    if (Date.now() - s > 20000) add(where, "느림", `${Date.now() - s}ms`);
  }
}

async function main() {
  mkdirSync("screenshots/_tmp/qa", { recursive: true });
  const b = await chromium.launch({ args: ["--mute-audio"] }); // 버튼을 모두 눌러 보므로 좌석 '설명 듣기'(음성 읽기)가 실제로 소리를 낸다 — 점검 중에는 끈다
  if (ONLY === "chat") {
    const only = await ctxFor(b, "ko", 1280);
    await chatChecks(only);
    await only.close();
    await b.close();
    console.log(`챗봇 ${findings.length}건: ${findings.map((f) => `${f.where} ${f.kind} ${f.detail}`).join(" / ")}`);
    return;
  }
  // 1) 화면 × 언어 × 폭
  for (const lang of LANGS) for (const w of [390, 1280]) {
    if (QUICK && !(lang === "ko" || lang === "en")) continue;
    const ctx = await ctxFor(b, lang, w);
    const page = await ctx.newPage();
    let cur = "";
    wire(page, () => cur);
    const list = lang === "ko" || lang === "en" ? PAGES : PAGES.filter((p) => MAJOR.has(p));
    for (const p of list) { cur = `화면 ${lang} ${w} ${p}`; await checkPage(page, p, lang, w, "화면"); }
    await ctx.close();
    console.log(`화면 ${lang} ${w}: 완료, 누적 발견 ${findings.length}`);
  }
  // 2) 다크·고대비·글자 크게 (ko 390, 대표 6화면)
  for (const [mode, cookie] of [["다크", "olpark_dark"], ["고대비", "olpark_contrast"], ["글자 크게", "olpark_lg"]] as const) {
    const ctx = await ctxFor(b, "ko", 390, { [cookie]: "1" });
    const page = await ctx.newPage();
    let cur = "";
    wire(page, () => cur);
    for (const p of ["/", "/exit?venue=kspodome", "/chat", "/calendar", "/seats?venue=kspodome", `/events/${EVENTS[0]}`]) { cur = `${mode} ko 390 ${p}`; await checkPage(page, p, "ko", 390, mode); }
    await ctx.close();
  }
  // 3) 모든 버튼 눌러 보기 (ko 1280, en 390)
  for (const [lang, w] of [["ko", 1280], ["en", 390]] as const) {
    const ctx = await ctxFor(b, lang, w);
    const page = await ctx.newPage();
    let cur = "";
    wire(page, () => cur);
    for (const p of PAGES.filter((x) => MAJOR.has(x) || x.startsWith("/admin"))) { cur = `clicks ${lang} ${w} ${p}`; await checkPage(page, p, lang, w, "clicks"); await clickAll(page, cur); }
    await ctx.close();
  }
  // 4) API, 5) 챗봇
  const api = await ctxFor(b, "ko", 1280);
  await apiChecks(api);
  if (!QUICK) await chatChecks(api);
  await api.close();
  await b.close();

  const byKind = new Map<string, number>();
  for (const f of findings) byKind.set(f.kind, (byKind.get(f.kind) ?? 0) + 1);
  const md = [
    `# QA 스윕 — ${BASE} (${new Date().toISOString()})`,
    "",
    `발견 ${findings.length}건 · 종류별: ${[...byKind].map(([k, v]) => `${k} ${v}`).join(" · ")} · TMAP 성공 응답 ${routeMapTmap}건(캐시 포함 상한)`,
    "",
    "| 위치 | 종류 | 내용 |",
    "|---|---|---|",
    ...findings.map((f) => `| ${f.where} | ${f.kind} | ${f.detail.replace(/\|/g, "\\|")} |`),
    "",
  ].join("\n");
  mkdirSync(OUT.includes("/") ? OUT.slice(0, OUT.lastIndexOf("/")) : ".", { recursive: true });
  writeFileSync(OUT, md);
  writeFileSync(OUT.replace(/\.md$/, ".json"), JSON.stringify({ base: BASE, findings, routeMapTmap }, null, 1));
  console.log(md.split("\n").slice(0, 3).join("\n"));
  console.log(`→ ${OUT}`);
}
void main();
