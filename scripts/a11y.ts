/**
 * 접근성 전수 점검(E-2) — axe-core(WCAG 2.1 A/AA).
 *  - 모든 화면 × ko·en, 주요 화면(홈·내 공연·출차·챗봇) × ja·zh
 *  - 라이트·다크·고대비·글자 크게 모드(쿠키 olpark_dark / olpark_contrast / olpark_lg)
 *  - 열린 상태: 공연 선택 바텀시트, 내 공연 여정(지도 패널), 주차 위치 저장 창, 공영주차장 창, 대중교통 창
 *  - 키보드만으로: 여정 타임라인 → 경로 전환 → 주차 저장 → 바텀시트 조작
 * 선행: 앱 실행(npm run build && npx next start -p 3101)
 * 사용: BASE_URL=http://localhost:3101 npx tsx --env-file=.env scripts/a11y.ts → docs/a11y-report.md
 */
import AxeBuilder from "@axe-core/playwright";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3101";
const ADMIN = createHash("sha256").update(`olpark:${process.env.ADMIN_PASSWORD || "olpark2026"}`).digest("hex").slice(0, 32);
const MYSHOW = JSON.stringify({ id: "PF297746", title: "[서울] 2026 이승철 40주년 콘서트 [THE VOICE: LEE SEUNG CHUL]", venue: "kspodome", venueName: "KSPO DOME(체조경기장)", startDate: "2026-12-04", endDate: "2026-12-06", schedule: "금요일(19:00), 토요일 ~ 일요일(16:00)", runtimeMin: 120, date: "2026-12-04" });
const ALL_PAGES: { name: string; path: string; admin?: boolean; myshow?: boolean }[] = [
  { name: "홈(행동 문구)", path: "/" },
  { name: "홈(내 공연 여정)", path: "/", myshow: true },
  { name: "AI 도우미", path: "/chat" },
  { name: "출차 예보", path: "/exit?venue=kspodome" },
  { name: "붐빔 캘린더", path: "/calendar?month=2026-12&day=2026-12-04" },
  { name: "좌석 시야", path: "/seats" },
  { name: "유실물", path: "/lost?q=wallet" },
  { name: "생활체육", path: "/local?tab=pool&q=%EC%88%98%EC%98%81" },
  { name: "공연 상세", path: "/events/PF297746" },
  { name: "더보기", path: "/more" },
  { name: "운영자(로그인 화면)", path: "/admin" },
  { name: "운영자 대시보드", path: "/admin?date=2026-11-29", admin: true },
  { name: "개발자·MCP", path: "/developers" },
  { name: "404", path: "/no-such-page" },
];
const MAJOR = new Set(["홈(행동 문구)", "홈(내 공연 여정)", "출차 예보", "AI 도우미"]);
const MODES: [string, Record<string, string>][] = [
  ["light", {}],
  ["dark", { olpark_dark: "1" }],
  ["hc", { olpark_contrast: "1" }],
  // 글자 크게(루트 125%) — 2026-12-01 디자인 정돈 때 추가: 글자 체계를 바꿨으므로 큰 글자에서도 위반이 없는지 같은 범위로 본다
  ["lg", { olpark_lg: "1" }],
];
type Row = { lang: string; mode: string; page: string; state: string; n: number; detail: string };
const rows: Row[] = [];
const kb: string[] = [];

async function axe(page: Page, lang: string, mode: string, name: string, state = "기본") {
  const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  rows.push({ lang, mode, page: name, state, n: res.violations.length, detail: res.violations.map((v) => `${v.id}(${v.nodes.length}: ${v.nodes[0]?.target?.join(" ") ?? ""})`).join("; ") });
  console.log(lang, mode, name, state, res.violations.length ? res.violations.map((v) => v.id).join(",") : "ok");
}
async function ctxFor(browser: Awaited<ReturnType<typeof chromium.launch>>, lang: string, cookies: Record<string, string>, admin = false) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: { ko: "ko-KR", en: "en-US", ja: "ja-JP", zh: "zh-CN" }[lang] });
  const host = new URL(BASE).hostname;
  await ctx.addCookies([
    { name: "olpark_locale", value: lang, url: BASE },
    ...Object.entries(cookies).map(([name, value]) => ({ name, value, url: BASE })),
    ...(admin ? [{ name: "olpark_admin", value: ADMIN, domain: host, path: "/admin" }] : []),
  ]);
  return ctx;
}
const goto = (p: Page, path: string) => p.goto(BASE + path, { waitUntil: "load", timeout: 90000 });
const settle = (p: Page, ms = 1200) => p.waitForTimeout(ms);
async function waitMap(p: Page) {
  await p.waitForFunction(() => /© TMAP|OSM/.test(document.body.innerText), null, { timeout: 60000 }).catch(() => {});
  await settle(p, 2500);
}

async function run() {
  const browser = await chromium.launch();
  for (const lang of ["ko", "en", "ja", "zh"]) {
    const pages = ALL_PAGES.filter((p) => lang === "ko" || lang === "en" || MAJOR.has(p.name));
    for (const [mode, cookies] of MODES) {
      for (const pg of pages) {
        const ctx = await ctxFor(browser, lang, cookies, pg.admin);
        const page = await ctx.newPage();
        try {
        if (pg.myshow) await page.addInitScript((v) => localStorage.setItem("olpark_myshow", v), MYSHOW);
        await goto(page, pg.path);
        if (pg.myshow) await waitMap(page);
        else await settle(page);
        await axe(page, lang, mode, pg.name);
        // 열린 상태들
        if (pg.name === "홈(행동 문구)") {
          const btn = page.locator("section[aria-labelledby=goto-title] button[aria-haspopup=dialog]");
          if (await btn.isVisible().catch(() => false)) {
            await btn.click();
            await settle(page, 600);
            await axe(page, lang, mode, pg.name, "공연 선택 바텀시트 열림");
            await page.keyboard.press("Escape");
          }
          const lots = page.locator("button[aria-haspopup=dialog]", { hasText: /전체|All|すべて|全部/ }).first();
          // 공원 주차장이 붐비지 않으면 공영주차장 목록이 접혀 있다(시각에 따라 다름) → 펼친 뒤 창을 연다. 늘 같은 상태 수를 점검하기 위해서다
          if (!(await lots.isVisible().catch(() => false))) {
            await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>("#parking details").forEach((d) => (d.open = true)));
            await settle(page, 200);
          }
          if (await lots.isVisible().catch(() => false)) {
            await lots.click();
            await settle(page, 600);
            await axe(page, lang, mode, pg.name, "공영주차장 창 열림");
            await page.keyboard.press("Escape");
          }
        }
        if (pg.myshow) {
          const pk = page.locator("section[aria-labelledby=myshow-title] button[aria-haspopup=dialog]").first();
          if (await pk.isVisible().catch(() => false)) {
            await pk.click();
            await settle(page, 600);
            await axe(page, lang, mode, pg.name, "주차 위치 저장 창 열림");
            await page.keyboard.press("Escape");
          }
        }
        if (pg.name === "출차 예보") {
          await waitMap(page);
          await axe(page, lang, mode, pg.name, "지도 패널 로드 뒤");
          const tr = page.locator("button[aria-haspopup=dialog]").first();
          if (await tr.isVisible().catch(() => false)) {
            await tr.click();
            await settle(page, 600);
            await axe(page, lang, mode, pg.name, "대중교통 창 열림");
            await page.keyboard.press("Escape");
          }
        }
        } catch (e) {
          rows.push({ lang, mode, page: pg.name, state: "점검 실패", n: -1, detail: e instanceof Error ? e.message.slice(0, 120) : String(e) });
          console.error("fail", lang, mode, pg.name, e instanceof Error ? e.message.slice(0, 100) : e);
        }
        await ctx.close();
      }
    }
  }
  try {
    await keyboard(browser);
  } catch (e) {
    kb.push(`| (실행 중단) | **실패** | ${e instanceof Error ? e.message.slice(0, 120) : String(e)} |`);
  }
  await browser.close();
  report();
}

/** 키보드만으로 끝까지 조작 — 결과는 통과/실패 문장으로 남긴다 */
async function keyboard(browser: Awaited<ReturnType<typeof chromium.launch>>) {
  const ok = (name: string, pass: boolean, note = "") => kb.push(`| ${name} | ${pass ? "통과" : "**실패**"} | ${note} |`);
  // 1) 바텀시트: 행동 문구 → Enter → 공연 Tab → Enter → 날짜 Enter → 저장됨
  let ctx = await ctxFor(browser, "ko", {});
  let page = await ctx.newPage();
  await goto(page, "/");
  await settle(page);
  const cta = page.locator("section[aria-labelledby=goto-title] button[aria-haspopup=dialog]");
  await cta.focus();
  await page.keyboard.press("Enter");
  await settle(page, 500);
  const opened = await page.locator("dialog[open]").count();
  await page.keyboard.press("Tab"); // 닫기
  await page.keyboard.press("Tab"); // 첫 공연
  await page.keyboard.press("Enter");
  await settle(page, 500);
  if (await page.locator("dialog[open]").count()) {
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await settle(page, 500);
  }
  const saved = await page.evaluate(() => !!localStorage.getItem("olpark_myshow"));
  ok("바텀시트에서 공연·날짜 선택(Enter·Tab)", opened > 0 && saved, `시트 열림 ${opened > 0}, 저장 ${saved}`);
  await ctx.close();
  // 2) 여정: 계단 없는 길 스위치(role=switch, aria-checked — F-16) → Space, 주차 저장 창 → 라디오 → 메모 → 저장
  ctx = await ctxFor(browser, "ko", {});
  page = await ctx.newPage();
  await page.addInitScript((v) => localStorage.setItem("olpark_myshow", v), MYSHOW);
  await goto(page, "/");
  await waitMap(page);
  const sf = page.locator("section[aria-labelledby=myshow-title] button[role=switch]", { hasText: /계단 없는 길/ }).first();
  await sf.focus();
  await page.keyboard.press("Space");
  await settle(page, 800);
  const pressed = await sf.getAttribute("aria-checked");
  const stored = await page.evaluate(() => localStorage.getItem("olpark-stepfree"));
  ok("여정 타임라인: 경로 전환(Space) → 계단 없는 길 켜짐·저장", pressed === "true" && stored === "1", `aria-checked=${pressed}, 저장=${stored}`);
  const pk = page.locator("section[aria-labelledby=myshow-title] button[aria-haspopup=dialog]").first();
  await pk.focus();
  await page.keyboard.press("Enter");
  await settle(page, 500);
  const dlgOpen = await page.locator("dialog[open]").count();
  await page.locator("dialog[open] input[type=radio]").first().focus(); // 첫 라디오
  await page.keyboard.press("ArrowDown"); // 남2문
  await page.keyboard.press("Tab"); // 메모
  await page.keyboard.type("P5 기둥");
  await page.keyboard.press("Enter"); // 폼 제출
  await settle(page, 600);
  const spot = await page.evaluate(() => localStorage.getItem("olpark_parking"));
  ok("주차 위치 저장 창(Enter → 라디오 ↓ → 메모 → Enter)", dlgOpen > 0 && !!spot && /south2/.test(spot ?? ""), `창 열림 ${dlgOpen > 0}, 저장 ${spot ?? "없음"}`);
  // 타임라인 전체를 Tab 으로 지나가며 포커스가 보이는 요소에 머무는지 — 카드 첫 버튼(지우기)에서 시작
  await page.locator("section[aria-labelledby=myshow-title] button").first().focus();
  let focusable = 0;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const inCard = await page.evaluate(() => !!document.activeElement?.closest("section[aria-labelledby=myshow-title]"));
    if (inCard) focusable++;
  }
  ok("여정 타임라인 안의 조작 요소를 Tab 으로 지나감", focusable >= 8, `카드 안 포커스 ${focusable}회`);
  await ctx.close();
}

function report() {
  const total = rows.length, bad = rows.filter((r) => r.n !== 0);
  const md = [
    "# 접근성 자동 점검 (axe-core, WCAG 2.1 A/AA) — 전수",
    "",
    `\`scripts/a11y.ts\` 출력(${new Date().toISOString()}). 대상 ${BASE} · 1280×900.`,
    "",
    `- 점검 ${total}건(화면 × 언어 × 모드 × 상태) 중 위반이 있는 점검 **${bad.length}건**, 위반 규칙 합계 ${bad.reduce((a, r) => a + r.n, 0)}개.`,
    "- 언어: 모든 화면 ko·en, 주요 화면(홈 2종·출차·챗봇) ja·zh. 모드: 라이트·다크·고대비·글자 크게. 열린 상태: 공연 선택 바텀시트, 공영주차장 창, 여정 지도 패널, 주차 위치 저장 창, 대중교통 창.",
    "",
    "## 키보드만으로 조작",
    "",
    "| 흐름 | 결과 | 비고 |",
    "|---|---|---|",
    ...kb,
    "",
    "## 위반이 있는 점검",
    "",
    ...(bad.length ? ["| 언어 | 모드 | 화면 | 상태 | 위반 | 상세 |", "|---|---|---|---|---|---|", ...bad.map((r) => `| ${r.lang} | ${r.mode} | ${r.page} | ${r.state} | ${r.n} | ${r.detail} |`)] : ["없음"]),
    "",
    "## 전체 표",
    "",
    "| 언어 | 모드 | 화면 | 상태 | 위반 |",
    "|---|---|---|---|---|",
    ...rows.map((r) => `| ${r.lang} | ${r.mode} | ${r.page} | ${r.state} | ${r.n} |`),
    "",
  ];
  writeFileSync("docs/a11y-report.md", md.join("\n"));
  console.log(`→ docs/a11y-report.md (${total} checks, ${bad.length} with violations)`);
}
void run();
