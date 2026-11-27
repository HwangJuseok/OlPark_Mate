/**
 * 좌석 시야 대표 자리 전부 캡처 — 공연장마다 '대표 자리 바로 보기' 칩을 하나씩 눌러 1인칭 화면을 찍고,
 *   카드 닫기(✕)·전체 보기 버튼이 보이는지, ✕ 는 카드만 닫고 시야는 그대로인지, 전체 보기는 날아서 돌아가는지 확인한다.
 * 사용: npx tsx scripts/seat-reps-shot.ts <출력폴더>   (서버: localhost:3000, 환경변수 WIDTH)
 */
import { chromium } from "@playwright/test";

async function main() {
  const out = process.argv[2];
  const width = Number(process.env.WIDTH ?? 1440);
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await (await browser.newContext({ viewport: { width, height: 1000 } })).newPage();
  page.on("pageerror", (e) => console.log("page error:", String(e).slice(0, 200)));
  for (const venue of ["kspodome", "handball", "woori"]) {
    await page.goto(`http://localhost:3000/seats?venue=${venue}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /3D로 보기/ }).click();
    await page.waitForFunction(() => !!document.querySelector("canvas") && !document.body.innerText.includes("불러오는 중"), null, { timeout: 180000 });
    await page.waitForTimeout(2000);
    const view = page.locator("[aria-label$='3D 좌석 시야']").locator("..");
    await view.screenshot({ path: `${out}/${venue}-overview.png` });
    const chips = page.locator("div:has(> p:text('대표 자리 바로 보기')) button");
    const n = await chips.count();
    for (let k = 0; k < n; k++) {
      const name = (await chips.nth(k).innerText()).trim();
      await chips.nth(k).click();
      await page.waitForTimeout(1200);
      const back = page.getByRole("button", { name: "전체 보기로 돌아가기" });
      const x = page.getByRole("button", { name: "카드 닫기" });
      const card = (await page.locator("p:has-text('무대 중앙까지')").first().innerText().catch(() => "")).trim();
      console.log(`${venue} [${name}] 카드✕ ${(await x.isVisible()) ? "보임" : "없음"} · 전체보기 ${(await back.isVisible()) ? "보임" : "없음"} · ${card}`);
      await view.screenshot({ path: `${out}/${venue}-${k}.png` });
    }
    // ✕ → 카드만 닫힘(시야 유지), 전체 보기 → 날아가는 중간 모습과 도착
    await page.getByRole("button", { name: "카드 닫기" }).click();
    await page.waitForTimeout(400);
    console.log(`${venue} ✕ 뒤: 카드 ${await page.getByRole("button", { name: "카드 닫기" }).count()}개, 여전히 내 자리 ${await page.getByRole("button", { name: "전체 보기로 돌아가기" }).isVisible()}`);
    await view.screenshot({ path: `${out}/${venue}-cardclosed.png` });
    await page.getByRole("button", { name: "전체 보기로 돌아가기" }).click();
    await page.waitForTimeout(450);
    await view.screenshot({ path: `${out}/${venue}-flying.png` });
    await page.waitForTimeout(1200);
    await view.screenshot({ path: `${out}/${venue}-back.png` });
  }
  await browser.close();
}
void main();
