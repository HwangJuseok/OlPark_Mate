/** 좌석별 시야 미리보기 확인: 3D 불러오기 → 좌석 버튼마다 캡처 + 접근성 점검 — npx tsx scripts/seat-shot.ts <출력폴더> (서버: localhost:3000) */
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";

async function main() {
  const out = process.argv[2];
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("http://localhost:3000/events/PF301499", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /3D/ }).first().click();
  await page.waitForFunction(() => (document.querySelector("model-viewer") as unknown as { loaded?: boolean })?.loaded === true, null, { timeout: 120000 });
  const group = page.getByRole("group");
  const buttons = group.getByRole("button");
  const n = await buttons.count();
  console.log("seat buttons:", n, (await buttons.allTextContents()).join(" / "));
  for (let i = 0; i < n; i++) {
    await buttons.nth(i).click();
    await page.waitForTimeout(2500);
    const card = page.locator("section:has(model-viewer)").first();
    await card.screenshot({ path: `${out}/seat-${i}.png` });
  }
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  for (const v of r.violations) for (const x of v.nodes) console.log(v.id, x.target.join(" "), (x.any[0]?.message ?? "").slice(0, 120));
  console.log("axe violations:", r.violations.length);
  await browser.close();
}
void main();
