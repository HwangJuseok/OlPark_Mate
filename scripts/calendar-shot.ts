/** 캘린더: 날짜 선택 → 공연 목록 → 공연 요약 창 확인 + 접근성 점검 — npx tsx scripts/calendar-shot.ts <출력폴더> [YYYY-MM-DD] (서버: localhost:3000) */
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";

async function main() {
  const out = process.argv[2];
  const day = process.argv[3] ?? "2026-12-04";
  const browser = await chromium.launch();
  for (const [w, h] of [
    [1280, 900],
    [390, 844],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await page.goto(`http://localhost:3000/calendar?month=${day.slice(0, 7)}&day=${day}`, { waitUntil: "networkidle" });
    const items = page.locator("ul li button");
    console.log(w, "clickable events:", await items.count());
    await items.first().click();
    await page.waitForSelector("dialog[open]");
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/cal-event-${w}.png` });
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    for (const v of r.violations) for (const n of v.nodes) console.log(w, v.id, n.target.join(" "), (n.any[0]?.message ?? "").slice(0, 120));
    const links = await page.locator("dialog[open] a").evaluateAll((as) => as.map((a) => `${a.textContent?.trim()} → ${(a as HTMLAnchorElement).getAttribute("href")}`));
    console.log(w, links.join(" | "));
    await ctx.close();
  }
  await browser.close();
}
void main();
