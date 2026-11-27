/**
 * 빠른 화면 확인용 스크린샷 (모바일 390px, 전체 페이지)
 * AXE=1 이면 접근성 위반 요소를 출력 · WIDTH=1280 화면 폭 · DARK=1 다크 모드
 * 사용: OUT_DIR=<폴더> BASE_URL=http://localhost:3000 npx tsx scripts/shot.ts / /exit /calendar
 */
import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = process.env.OUT_DIR ?? "screenshots/tmp";

async function main() {
  mkdirSync(OUT, { recursive: true });
  const paths = process.argv.slice(2).length ? process.argv.slice(2) : ["/"];
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: Number(process.env.WIDTH ?? 390), height: 900 }, deviceScaleFactor: 1, locale: "ko-KR", colorScheme: (process.env.SCHEME as "light" | "dark") ?? "light" });
  // DARK=1: 다크 모드 쿠키, HC=1: 고대비 쿠키
  const host = new URL(BASE).hostname;
  if (process.env.DARK) await ctx.addCookies([{ name: "olpark_dark", value: "1", domain: host, path: "/" }]);
  if (process.env.HC) await ctx.addCookies([{ name: "olpark_contrast", value: "1", domain: host, path: "/" }]);
  for (const p of paths) {
    const page = await ctx.newPage();
    await page.goto(BASE + p, { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
    if (process.env.AXE) {
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      for (const v of r.violations) for (const n of v.nodes) console.log(p, v.id, n.target.join(" "), (n.any[0]?.message ?? "").slice(0, 140));
    }
    await page.addStyleTag({ content: "nav[aria-label=main]{position:static!important} header{position:static!important} .pb-safe{padding-bottom:1rem!important}" });
    const file = `${OUT}/${p.replace(/[^a-z0-9]+/gi, "_") || "home"}.png`;
    await page.screenshot({ path: file, fullPage: true });
    console.log(file);
    await page.close();
  }
  await browser.close();
}
void main();
