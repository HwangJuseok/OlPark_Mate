/**
 * PWA 아이콘 PNG 만들기 — public/icons/icon.svg(O·P 두 그루 나무 모양(A안, 2026-11-29))를 192·512px PNG 로.
 * 사용: npx tsx scripts/make-icons.ts [미리보기 폴더]
 *   미리보기 폴더를 주면 원형으로 잘린(maskable) 모습도 저장해 안전 영역 안에 들어오는지 확인할 수 있다.
 */
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

async function main() {
  const preview = process.argv[2];
  const svg = readFileSync("public/icons/icon.svg", "utf8");
  const browser = await chromium.launch();
  for (const size of [192, 512]) {
    const p = await browser.newPage({ viewport: { width: size, height: size } });
    await p.setContent(`<html><body style="margin:0">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
    await p.screenshot({ path: `public/icons/icon-${size}.png`, omitBackground: true });
    if (preview && size === 512) {
      await p.setContent(`<html><body style="margin:0;background:#ddd"><div style="width:512px;height:512px;border-radius:50%;overflow:hidden;transform:scale(.8);transform-origin:center">${svg.replace("<svg ", `<svg width="512" height="512" `)}</div></body></html>`);
      await p.screenshot({ path: `${preview}/icon-maskable-preview.png` });
    }
    await p.close();
  }
  await browser.close();
  console.log("public/icons/icon-192.png, icon-512.png");
}
void main();
