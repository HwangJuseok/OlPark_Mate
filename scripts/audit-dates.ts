/**
 * 날짜·시간 논리 점검(최종 점검 2-2). '지금'을 OLPARK_NOW 로 바꿔 가며(자식 프로세스마다 하나) 도구가 KST 기준으로 답하는지 본다. 저장본만(OLPARK_OFFLINE=1).
 *  - 자정 직전·직후, 월말·연말(12/31 → 1/1), 주말, 공연 종료 직후, 여러 날 이어지는 공연, 12월
 *  - '오늘'·'다음 공연'·'다가오는'에 지난 일정이 섞이지 않는가, 기본 날짜·월이 KST 오늘인가, 유실물 보관 판정이 날짜에 따라 바뀌는가
 * 사용: npx tsx --conditions=react-server scripts/audit-dates.ts            (전체 시각을 차례로 실행)
 */
import { spawnSync } from "node:child_process";

const INSTANTS: [string, string, string][] = [
  // [설명, OLPARK_NOW(KST), 기대하는 KST 오늘]
  ["자정 직전(월말)", "2026-11-30T23:59:30+09:00", "2026-11-30"],
  ["자정 직후(월초)", "2026-12-01T00:00:30+09:00", "2026-12-01"],
  ["새벽(UTC 로는 전날)", "2026-12-05T08:30:00+09:00", "2026-12-05"],
  ["공연 시작 전(토)", "2026-12-05T12:00:00+09:00", "2026-12-05"],
  ["공연 종료 직후(금 21:05, 이승철 19:00+120분)", "2026-12-04T21:05:00+09:00", "2026-12-04"],
  ["주말 밤(일)", "2026-12-06T22:30:00+09:00", "2026-12-06"],
  ["연말 자정 직전", "2026-12-31T23:59:30+09:00", "2026-12-31"],
  ["새해 자정 직후", "2027-01-01T00:00:30+09:00", "2027-01-01"],
  ["장기 공연 마지막 날 뒤(최현우 ~2027-01-03)", "2027-01-04T10:00:00+09:00", "2027-01-04"],
  ["이관 주기를 넘긴 뒤", "2027-02-01T12:00:00+09:00", "2027-02-01"],
];

async function child() {
  const want = process.env.AUDIT_TODAY!;
  const { todayKST, hourKST, nowKST } = await import("../lib/time");
  const { callTool } = await import("../lib/tools");
  const bad: string[] = [];
  const ok = (cond: boolean, msg: string) => { if (!cond) bad.push(msg); };
  const today = todayKST();
  const hhmm = nowKST().toISOString().slice(11, 16);
  ok(today === want, `todayKST ${today} ≠ ${want}`);
  ok(hourKST() === Number(process.env.OLPARK_NOW!.slice(11, 13)), `hourKST ${hourKST()}`);
  type Ev = { title: string; startDate: string; endDate?: string; schedule?: string };
  // 다가오는 공연(기본: 오늘부터 30일)
  const up = await callTool("get_events", { lang: "ko" });
  const evs = (up.data as { events: Ev[] }).events;
  const past = evs.filter((e) => (e.endDate ?? e.startDate) < today);
  ok(past.length === 0, `다가오는 공연에 지난 일정 ${past.length}건: ${past.slice(0, 2).map((e) => `${e.title}(${e.endDate ?? e.startDate})`).join(", ")}`);
  const next = up.summary.match(/다음 공연: (\d{4}-\d{2}-\d{2})(?: (\d{2}:\d{2}))?/);
  if (next) {
    ok(next[1] >= today, `다음 공연 날짜 ${next[1]} 가 오늘(${today}) 이전`);
    if (next[1] === today && next[2]) ok(next[2] >= hhmm, `다음 공연 ${next[1]} ${next[2]} 가 지금(${hhmm}) 이전`);
  }
  // 오늘 하루
  const td = await callTool("get_events", { date_from: today, date_to: today, lang: "ko" });
  for (const e of (td.data as { events: Ev[] }).events) ok(e.startDate <= today && (e.endDate ?? e.startDate) >= today, `오늘 공연에 범위 밖 일정: ${e.title} ${e.startDate}~${e.endDate}`);
  // 기본 날짜·월
  const w = await callTool("get_weather", { lang: "ko" });
  ok(w.summary.includes(today), `날씨 기본 날짜가 오늘이 아님: ${w.summary.slice(0, 40)}`);
  const c = await callTool("get_crowd_calendar", { lang: "ko" });
  ok(c.summary.startsWith(today.slice(0, 7)), `붐빔 캘린더 기본 월: ${c.summary.slice(0, 20)}`);
  const days = (c.data as { days: { date: string }[] }).days;
  ok(days.every((d) => d.date.startsWith(today.slice(0, 7))) && days.length >= 28 && days.length <= 31, `붐빔 캘린더 날짜 수 ${days.length}`);
  const o = await callTool("get_ops_forecast", { lang: "ko" });
  ok(o.summary.startsWith(today), `운영 예보 기본 날짜: ${o.summary.slice(0, 20)}`);
  const x = await callTool("predict_exit_wait", { venue: "kspodome", lang: "ko" });
  ok(!!x.summary, "출차 예보 빈 답");
  // 유실물: 보관 중은 가장 최근 이관 뒤 접수 + 이관 주기(63일) 안
  const l = await callTool("search_lost_items", { query: "", lang: "ko" });
  const held = Number(l.summary.match(/안내센터 보관 (\d+)/)?.[1] ?? -1);
  const expectHeld = today <= "2027-01-20" ? 1 : 0; // 2026-11-18 접수 + 63일 = 2027-01-20
  ok(held === expectHeld, `유실물 안내센터 보관 ${held}(기대 ${expectHeld})`);
  // 공지: 제목 연도가 작년보다 오래된 글이 섞이지 않는가
  const n = await callTool("get_notices", { limit: 20, lang: "ko" });
  const cut = Number(today.slice(0, 4)) - 1;
  for (const p of (n.data as { items?: { title: string }[] }).items ?? []) { const ys = [...p.title.matchAll(/(?<!\d)(20\d{2})(?!\d)/g)].map((m) => +m[1]).filter((y) => y <= cut + 2); if (ys.length) ok(Math.max(...ys) >= cut, `공지에 옛 연도 글: ${p.title}`); }
  console.log(JSON.stringify({ today, hhmm, upcoming: evs.length, next: next ? `${next[1]} ${next[2] ?? ""}`.trim() : null, todays: (td.data as { events: Ev[] }).events.length, held, bad }));
}

function parent() {
  let total = 0;
  for (const [label, now, want] of INSTANTS) {
    const r = spawnSync(process.execPath, [...process.execArgv, process.argv[1], "--child"], { env: { ...process.env, OLPARK_OFFLINE: "1", OLPARK_NOW: now, AUDIT_TODAY: want }, encoding: "utf8" });
    const line = r.stdout.trim().split("\n").at(-1) ?? "";
    let out: { today: string; hhmm: string; upcoming: number; next: string | null; todays: number; held: number; bad: string[] } | null = null;
    try { out = JSON.parse(line); } catch { /* 아래에서 실패 처리 */ }
    if (!out) { total++; console.log(`✗ ${label} (${now}): 실행 실패 ${(r.stderr || line).slice(0, 200)}`); continue; }
    total += out.bad.length;
    console.log(`${out.bad.length ? "✗" : "✓"} ${label} (${now}) → 오늘 ${out.today} ${out.hhmm} · 다가오는 ${out.upcoming}건 · 다음 ${out.next ?? "없음"} · 오늘 공연 ${out.todays}건 · 안내센터 보관 ${out.held}${out.bad.length ? `\n    ${out.bad.join("\n    ")}` : ""}`);
  }
  console.log(total ? `\n문제 ${total}건` : `\n시각 ${INSTANTS.length}개 모두 통과`);
  process.exit(total ? 1 : 0);
}

if (process.argv.includes("--child")) void child().then(() => process.exit(0));
else parent();
