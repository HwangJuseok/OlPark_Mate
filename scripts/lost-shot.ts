/** 유실물 목록·상세 창 확인 (PC 1280, 휴대폰 390) + 상세 창 열린 상태 접근성 점검 — npx tsx scripts/lost-shot.ts <출력폴더> (서버: localhost:3000) */
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";

async function main() {
  const out = process.argv[2];
  const browser = await chromium.launch();
  for (const [w, h] of [
    [1280, 900],
    [390, 844],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await page.goto("http://localhost:3000/lost?q=%EC%A7%80%EA%B0%91", { waitUntil: "networkidle" });
    await page.screenshot({ path: `${out}/lost-list-${w}.png` });
    // 연락완료가 있는 행을 하나 눌러 상세 창 열기
    const target = w > 800 ? page.locator("tbody tr").nth(1) : page.locator("ul li button").nth(1);
    await target.click();
    await page.waitForSelector("dialog[open]");
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/lost-detail-${w}.png` });
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    for (const v of r.violations) for (const n of v.nodes) console.log(w, v.id, n.target.join(" "), (n.any[0]?.message ?? "").slice(0, 120));
    await page.keyboard.press("Escape");
    console.log(w, "dialog closed:", (await page.locator("dialog[open]").count()) === 0);
    await ctx.close();
  }
  await browser.close();
}
void main();
