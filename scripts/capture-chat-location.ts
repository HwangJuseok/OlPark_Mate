/**
 * AI 도우미 '위치 기준' 답 화면 캡처(README·기획서 그림용, 2026-12-01).
 * 실제 브라우저에서 위치 권한을 허락하고(공원 안 좌표 — 화면에는 좌표가 나오지 않는다) '내 위치로 찾기' → "화장실 어디"(ko).
 * 가까운 3곳·거리·도보 시간, 지도 버튼, 다음 질문 칩이 보이게 찍는다.
 *  - PC(1280px): screenshots/ko/02-chat.png(페이지 전체), 채팅 영역만 screenshots/_tmp/chat-pc-panel.png
 *  - 휴대폰(390px, 2배): screenshots/mobile/4-chat.png
 * 사용: BASE_URL=https://opmate.vercel.app npx tsx scripts/capture-chat-location.ts
 */
import { mkdirSync } from "node:fs";
import { chromium, type BrowserContext } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "https://opmate.vercel.app";
const IN_PARK = { latitude: 37.5187798, longitude: 127.1234518 }; // 88마당(편의시설 데이터의 실제 좌표)

async function ask(ctx: BrowserContext) {
  await ctx.addCookies([{ name: "olpark_locale", value: "ko", url: BASE }]);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/chat`, { waitUntil: "networkidle" });
  await p.getByRole("button", { name: /내 위치로 찾기/ }).click();
  await p.getByRole("button", { name: /내 위치 사용 중/ }).waitFor({ timeout: 15000 });
  await p.fill("#chat-input", "화장실 어디");
  await p.keyboard.press("Enter");
  await p.waitForFunction(() => document.querySelectorAll("ol[aria-live] > li").length >= 2 && document.querySelector("ol[aria-live]")?.getAttribute("aria-busy") === "false", null, { timeout: 90000 });
  await p.waitForTimeout(800);
  return p;
}

(async () => {
  mkdirSync("screenshots/_tmp", { recursive: true });
  const b = await chromium.launch();
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 1000 }, geolocation: IN_PARK, permissions: ["geolocation"] });
    const p = await ask(ctx);
    await p.screenshot({ path: "screenshots/ko/02-chat.png", fullPage: true });
    await p.locator("section").filter({ has: p.locator("#chat-input") }).first().screenshot({ path: "screenshots/_tmp/chat-pc-panel.png" });
    await ctx.close();
  }
  {
    // 폭 390px. 채팅창 높이가 화면 높이에 따라 정해져(100dvh − 12.5rem) 844px 화면에서는 카드·버튼·칩이 한 번에 들어가지 않는다 —
    // 높이 1000px 로 찍고, 다른 휴대폰 캡처와 같은 780×1688 이 되게 위쪽(머리글)을 잘라 낸다(화면 내용은 그대로)
    const ctx = await b.newContext({ viewport: { width: 390, height: 1000 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, geolocation: IN_PARK, permissions: ["geolocation"] });
    const p = await ask(ctx);
    await p.evaluate(() => {
      const box = document.querySelector("ol[aria-live]")?.parentElement as HTMLElement | null;
      const card = document.querySelector("ol[aria-live] li ol") as HTMLElement | null;
      if (box && card) box.scrollTop = card.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 12;
    });
    await p.waitForTimeout(400);
    const buf = await p.screenshot();
    const { default: sharp } = await import("sharp").catch(() => ({ default: null as never }));
    if (sharp) await sharp(buf).extract({ left: 0, top: 2000 - 1688, width: 780, height: 1688 }).toFile("screenshots/mobile/4-chat.png");
    else (await import("node:fs")).writeFileSync("screenshots/_tmp/chat-mobile-full.png", buf);
    await ctx.close();
  }
  await b.close();
  console.log("captured");
})();
