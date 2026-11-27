/**
 * KSPO DOME 3D 모델 구조 파악용 — 크기·중심을 재고 위/네 방향에서 캡처 (좌석 시야 프리셋을 정하기 위한 조사)
 * 사용: npx tsx scripts/venue-probe.ts <출력폴더> [orbit ...]   (서버: localhost:3000)
 *   orbit 예: "0deg 0deg 80m" (theta phi radius). target 은 env TARGET="x y z"(m)
 */
import { chromium } from "@playwright/test";

async function main() {
  const out = process.argv[2];
  const orbits = process.argv.slice(3);
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.goto("http://localhost:3000/events/PF301499", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /3D/ }).first().click();
  await page.waitForSelector("model-viewer");
  await page.waitForFunction(() => (document.querySelector("model-viewer") as unknown as { loaded?: boolean })?.loaded === true, null, { timeout: 120000 });
  const info = await page.evaluate(() => {
    const mv = document.querySelector("model-viewer") as unknown as { getDimensions(): { x: number; y: number; z: number }; getBoundingBoxCenter(): { x: number; y: number; z: number } };
    const d = mv.getDimensions();
    const c = mv.getBoundingBoxCenter();
    return { dims: { x: d.x, y: d.y, z: d.z }, center: { x: c.x, y: c.y, z: c.z } };
  });
  console.log(JSON.stringify(info));
  const list = orbits.length ? orbits : ["0deg 0.1deg 160m", "0deg 75deg 170m", "90deg 75deg 170m", "180deg 75deg 170m", "270deg 75deg 170m"];
  for (const [i, o] of list.entries()) {
    await page.evaluate(
      ([orbit, target]) => {
        const mv = document.querySelector("model-viewer") as HTMLElement & { jumpCameraToGoal(): void };
        mv.removeAttribute("auto-rotate");
        mv.setAttribute("min-camera-orbit", "auto 0deg 0m");
        mv.setAttribute("max-camera-orbit", "auto 180deg 1000m");
        mv.setAttribute("field-of-view", "45deg");
        if (target) mv.setAttribute("camera-target", target);
        mv.setAttribute("camera-orbit", orbit);
        mv.style.height = "640px";
        mv.jumpCameraToGoal();
      },
      [o, process.env.TARGET ?? ""],
    );
    await page.waitForTimeout(1500);
    await page.locator("model-viewer").screenshot({ path: `${out}/venue-${i}.png` });
    console.log(i, o);
  }
  await browser.close();
}
void main();
