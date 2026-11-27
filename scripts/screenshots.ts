/**
 * 기획서용 스크린샷 + 접근성 자동 점검 + PWA 아이콘 PNG 생성.
 * 선행: 앱 실행 (npm run build && npm start -- -p 3123)
 * 사용: BASE_URL=http://localhost:3123 npx tsx scripts/screenshots.ts
 * 결과: screenshots/<lang>/<page>.png, docs/a11y-report.md, public/icons/icon-192.png·icon-512.png
 */
import AxeBuilder from "@axe-core/playwright";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const ADMIN = createHash("sha256").update(`olpark:${process.env.ADMIN_PASSWORD || "olpark2026"}`).digest("hex").slice(0, 32);
const PAGES: { name: string; path: string; chat?: string }[] = [
  { name: "01-home", path: "/" },
  { name: "02-chat", path: "/chat", chat: "ko" },
  { name: "03-exit", path: "/exit" },
  { name: "04-calendar", path: "/calendar?month=2026-10&day=2026-10-03" },
  { name: "05-lost", path: "/lost?q=wallet" },
  { name: "06-local", path: "/local?tab=pool&q=%EC%88%98%EC%98%81" },
  { name: "07-admin", path: "/admin?date=2025-11-24" },
  { name: "08-developers", path: "/developers" },
  { name: "09-event", path: "/events/B046-8006" },
];
const CHAT_Q: Record<string, string> = { ko: "공연 끝나고 차로 가면 얼마나 기다려?", en: "How long is the wait to drive out after a concert?" };

async function main() {
  const browser = await chromium.launch();
  // PWA 아이콘 PNG
  const svg = readFileSync("public/icons/icon.svg", "utf8");
  for (const size of [192, 512]) {
    const p = await browser.newPage({ viewport: { width: size, height: size } });
    await p.setContent(`<html><body style="margin:0">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
    await p.screenshot({ path: `public/icons/icon-${size}.png`, omitBackground: true });
    await p.close();
  }

  const a11y: string[] = ["# 접근성 자동 점검 (axe-core, WCAG 2.1 A/AA)", "", `- 대상: ${BASE} · 모바일 390×844 · ${new Date().toISOString()}`, "", "| 언어 | 화면 | 위반 규칙 수 | 상세 |", "|---|---|---|---|"];
  for (const lang of ["ko", "en"]) {
    mkdirSync(`screenshots/${lang}`, { recursive: true });
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: lang === "ko" ? "ko-KR" : "en-US" });
    await ctx.addCookies([
      { name: "olpark_locale", value: lang, url: BASE },
      { name: "olpark_admin", value: ADMIN, domain: new URL(BASE).hostname, path: "/admin" },
    ]);
    for (const pg of PAGES) {
      const page: Page = await ctx.newPage();
      await page.goto(BASE + pg.path, { waitUntil: "networkidle" });
      if (pg.chat) {
        await page.fill("#chat-input", CHAT_Q[lang]);
        await page.keyboard.press("Enter");
        await page.waitForSelector("li .card", { timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(800);
      }
      if (pg.name === "03-exit") await page.waitForSelector(".recharts-surface", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(400);
      // 전체 페이지 캡처 시 고정 하단 탭·헤더가 중간에 겹치지 않도록 정적 배치
      await page.addStyleTag({ content: "nav[aria-label=main]{position:static!important} header{position:static!important} form.sticky{position:static!important} .pb-safe{padding-bottom:1rem!important}" });
      await page.screenshot({ path: `screenshots/${lang}/${pg.name}.png`, fullPage: true });
      const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      a11y.push(`| ${lang} | ${pg.path} | ${res.violations.length} | ${res.violations.map((v) => `${v.id}(${v.nodes.length})`).join(", ") || "—"} |`);
      console.log(lang, pg.name, "violations:", res.violations.map((v) => v.id).join(",") || "none");
      await page.close();
    }
    await ctx.close();
  }
  await browser.close();
  writeFileSync("docs/a11y-report.md", a11y.join("\n") + "\n");
}
void main();
