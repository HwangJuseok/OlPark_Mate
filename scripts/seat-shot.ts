/**
 * 좌석 시야(/seats) 확인: 공연장 탭마다 3D 전체 보기 → 대표 자리 1인칭 → 좌석 찾기 → 일어서서·돌출무대 → 안내 닫기 → 크게 보기 → 캡처 + 접근성 점검
 * 사용: npx tsx scripts/seat-shot.ts <출력폴더>   (서버: localhost:3000, 환경변수 WIDTH·DARK)
 */
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";

async function main() {
  const out = process.argv[2];
  const width = Number(process.env.WIDTH ?? 1440);
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const ctx = await browser.newContext({ viewport: { width, height: 1000 } });
  if (process.env.DARK) await ctx.addCookies([{ name: "olpark_dark", value: "1", url: "http://localhost:3000" }]);
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && console.log("console error:", m.text().slice(0, 160)));
  page.on("pageerror", (e) => console.log("page error:", String(e).slice(0, 200)));
  await page.goto("http://localhost:3000/seats", { waitUntil: "networkidle" });
  await page.screenshot({ path: `${out}/seats-0-start.png`, fullPage: true });
  const ready = () => page.waitForFunction(() => !!document.querySelector("canvas") && !document.body.innerText.includes("불러오는 중"), null, { timeout: 180000 });
  const report = async () => (await page.locator("[aria-labelledby=report-h]").innerText().catch(() => "")).replace(/\n+/g, " | ").slice(0, 300);

  for (const [vi, venue] of ["KSPO DOME", "핸드볼경기장", "우리금융아트홀"].entries()) {
    await page.getByRole("tab", { name: venue }).click();
    const loadBtn = page.getByRole("button", { name: /3D로 보기/ });
    if (await loadBtn.count()) await loadBtn.click();
    await ready();
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/seats-${vi + 1}-overview.png` });
    // 3D 가운데 근처를 눌러 좌석 고르기(맞으면 1인칭으로)
    const chips = page.locator("button[aria-pressed]").filter({ hasText: /앞|정면|가운데|2층/ });
    await chips.first().click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/seats-${vi + 1}-seat.png` });
    console.log(`[${venue} 대표]`, await report());
    await page.getByRole("button", { name: "전체 보기로 돌아가기" }).click();
  }
  // KSPO: 좌석 찾기 2층 5구역 10열 6번 → 일어서서 → 돌출무대
  await page.getByRole("tab", { name: "KSPO DOME" }).click();
  await ready();
  await page.getByRole("radio", { name: "2층" }).click();
  await page.getByLabel("구역").selectOption("5");
  await page.getByLabel("열").selectOption("10");
  await page.getByLabel("번호").fill("6");
  await page.getByRole("button", { name: "이 자리에서 무대 보기" }).click();
  await page.waitForTimeout(1500);
  console.log("[찾기 2층 5-10-6]", await report());
  await page.screenshot({ path: `${out}/seats-4-sit.png` });
  await page.getByRole("radio", { name: "일어서서 볼 때" }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/seats-4-stand.png` });
  await page.waitForTimeout(800);
  console.log("[일어서서]", await report());
  await page.getByRole("button", { name: /돌출무대/ }).click();
  await page.waitForTimeout(1200);
  console.log("[돌출무대]", await report());
  await page.screenshot({ path: `${out}/seats-4-thrust-seat.png` });
  await page.getByRole("button", { name: "전체 보기로 돌아가기" }).click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/seats-4-thrust-overview.png`, fullPage: true });
  // 안내 카드 누르면 닫힘
  await page.getByRole("button", { name: "안내 닫기" }).click();
  console.log("hint closed:", (await page.getByRole("button", { name: "안내 닫기" }).count()) === 0);
  // 크게 보기: 3D 가로 전체, 나머지 아래로
  await page.getByRole("button", { name: /크게 보기/ }).click();
  await page.waitForTimeout(1500);
  const box = await page.locator("[aria-label$='3D 좌석 시야']").boundingBox();
  console.log("big 3D size:", Math.round(box?.width ?? 0), "x", Math.round(box?.height ?? 0));
  await page.screenshot({ path: `${out}/seats-5-big.png`, fullPage: true });
  await page.locator("button[aria-pressed]").filter({ hasText: "2층 정면" }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/seats-5-big-seat.png` });
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  for (const v of r.violations) for (const x of v.nodes) console.log(v.id, x.target.join(" "), (x.any[0]?.message ?? "").slice(0, 120));
  console.log("axe violations:", r.violations.length);
  await browser.close();
}
void main();
