/** 채팅 화면 확인: 빈 상태·답변 후를 PC(1280)·휴대폰(390) 뷰포트로 캡처 — npx tsx scripts/chat-shot.ts <출력폴더> (서버: localhost:3000) */
import { chromium } from "@playwright/test";

async function main() {
  const out = process.argv[2];
  const browser = await chromium.launch();
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto("http://localhost:3000/chat", { waitUntil: "networkidle" });
    await page.screenshot({ path: `${out}/chat-empty-${w}.png` });
    await page.fill("#chat-input", "오늘 공연 뭐 있어?");
    await page.keyboard.press("Enter");
    await page.waitForSelector("ol li:nth-child(2)", { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/chat-reply-${w}.png` });
    await page.close();
  }
  await browser.close();
  console.log("ok");
}
void main();
