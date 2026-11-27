/**
 * 내 자리 시야 확인: 좌석 배치도에서 구역을 골라 3D 시야·설명을 캡처 + 접근성 점검
 * 사용: npx tsx scripts/seat-shot.ts <출력폴더> [구역aria이름 ...]   (서버: localhost:3000)
 */
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";

async function main() {
  const out = process.argv[2];
  const picks = process.argv.slice(3).length ? process.argv.slice(3) : ["플로어 B1", "1층 5구역", "1층 1구역", "2층 6구역", "2층 1구역"];
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && console.log("console error:", m.text().slice(0, 160)));
  await page.goto("http://localhost:3000/events/PF301499", { waitUntil: "networkidle" });
  for (const [i, name] of picks.entries()) {
    await page.getByRole("button", { name, exact: true }).first().click();
    await page.waitForFunction(() => !document.body.innerText.includes("계산하고 있어요") && !!document.querySelector("canvas"), null, { timeout: 180000 });
    await page.waitForTimeout(1500);
    const card = page.locator("section:has(canvas)").first();
    await card.screenshot({ path: `${out}/seat-${i}.png` });
    const report = await page.locator("section:has(canvas) .rounded-2xl.bg-ink-50").first().innerText().catch(() => "");
    console.log(`[${name}]`, report.replace(/\n+/g, " | ").slice(0, 260));
  }
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  for (const v of r.violations) for (const x of v.nodes) console.log(v.id, x.target.join(" "), (x.any[0]?.message ?? "").slice(0, 120));
  console.log("axe violations:", r.violations.length);
  await browser.close();
}
void main();
