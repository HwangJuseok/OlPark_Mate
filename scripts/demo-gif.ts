/**
 * README용 시연 GIF(약 60초 분량, 휴대폰 화면) — 화면을 0.5초마다 찍어 이어 붙인다(GitHub README 에서 바로 재생되는 형식).
 * 흐름: 오늘 요약 → 근처 공영주차장 → 공연 상세에서 '내 공연' 저장 → 홈 '내 공연' 카드 → 출차 예보 → 내 좌석 시야(3D) → AI 도우미 → 생활체육 공지 펼치기
 * 선행: 앱 실행(npm run build && node node_modules/next/dist/bin/next start -p 3000)
 * 사용: BASE_URL=http://localhost:3000 npx tsx scripts/demo-gif.ts   → screenshots/demo.gif (python + Pillow 로 합침)
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const DIR = join(tmpdir(), "olpark-demo-frames");
const STEP = 500;
const frames: { file: string; ms: number }[] = [];

async function frame(page: Page, ms = STEP) {
  const file = join(DIR, `${String(frames.length).padStart(4, "0")}.png`);
  await page.screenshot({ path: file });
  frames.push({ file, ms });
}
/** ms 동안 STEP 마다 한 장 */
async function hold(page: Page, ms: number) {
  for (let t = 0; t < ms; t += STEP) {
    await frame(page);
    await page.waitForTimeout(STEP - 120);
  }
}
/** 화면 위에 단계 설명(자막) */
async function caption(page: Page, text: string) {
  await page.evaluate((t) => {
    let el = document.getElementById("demo-cap");
    if (!el) {
      el = document.createElement("div");
      el.id = "demo-cap";
      el.setAttribute(
        "style",
        "position:fixed;left:8px;right:8px;bottom:84px;z-index:99999;background:rgba(17,24,39,.88);color:#fff;font:600 15px/1.4 system-ui,sans-serif;padding:10px 14px;border-radius:14px;text-align:center;pointer-events:none",
      );
      document.body.appendChild(el);
    }
    el.textContent = t;
  }, text);
}
async function scrollBy(page: Page, px: number, steps = 6) {
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, px / steps);
    await page.waitForTimeout(140);
    await frame(page, 250);
  }
}

async function main() {
  rmSync(DIR, { recursive: true, force: true });
  mkdirSync(DIR, { recursive: true });
  const browser = await chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    locale: "ko-KR",
  });
  await ctx.addCookies([{ name: "olpark_locale", value: "ko", url: BASE }]);
  const page = await ctx.newPage();

  // 보여 줄 공연: 앞으로 30일 안, KOPIS 일정이 있는 KSPO DOME 공연(없으면 아무 공연)
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const to = new Date(Date.now() + 9 * 3600e3 + 30 * 86400e3)
    .toISOString()
    .slice(0, 10);
  const evs = (
    await (
      await page.request.get(
        `${BASE}/api/tools/get_events?date_from=${today}&date_to=${to}`,
      )
    ).json()
  ).data.events as {
    id: string;
    venue?: string;
    schedule?: string;
  }[];
  const ev =
    evs.find((e) => e.venue === "kspodome" && e.schedule) ??
    evs.find((e) => e.schedule) ??
    evs[0];

  // 1. 오늘 요약
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await caption(page, "① 오늘 요약 — 공연·주차·교통·날씨를 한 줄씩");
  await hold(page, 3500);
  // 2. 주차 카드(붐비면 근처 공영주차장)
  const lots = page.getByText(/근처 공영주차장/).last();
  await lots.scrollIntoViewIfNeeded().catch(() => {});
  const sum = page.locator("summary", { hasText: "근처 공영주차장" });
  if (await sum.count()) await sum.first().click();
  await caption(
    page,
    "② 공원 주차장이 붐비면 근처 공영주차장(실시간 빈자리·♿)",
  );
  await hold(page, 3500);

  // 3. 공연 상세 → 내 공연 저장
  await page.goto(`${BASE}/events/${encodeURIComponent(ev.id)}`, {
    waitUntil: "networkidle",
  });
  await caption(page, "③ 공연을 '내 공연'으로 저장 · 캘린더에 추가");
  await hold(page, 2000);
  await page.getByRole("button", { name: /내 공연으로 저장/ }).click();
  await hold(page, 2000);

  // 4. 홈 '내 공연' 카드
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await caption(page, "④ 홈 맨 위에 내 공연 — 시작·종료, 출차·좌석·길찾기");
  await hold(page, 3500);

  // 5. 출차 예보
  await page
    .getByRole("link", { name: /출차 예보/ })
    .first()
    .click();
  await page.waitForURL(/\/exit/);
  await page
    .waitForSelector(".recharts-surface", { timeout: 20000 })
    .catch(() => {});
  await caption(page, "⑤ 공연 끝나고 지금 vs 25분 뒤 — 출차 대기 예보");
  await hold(page, 2500);
  await scrollBy(page, 700);
  await hold(page, 2000);

  // 6. 내 좌석 시야(3D) — 불러오는 동안은 찍지 않는다
  await page.goto(BASE + "/seats", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /3D로 보기/ }).click();
  await page.waitForFunction(
    () =>
      !!document.querySelector("canvas") &&
      !document.querySelector("[aria-live] .animate-pulse"),
    null,
    { timeout: 180000 },
  );
  await page.waitForTimeout(2500);
  await caption(page, "⑥ 공연장 3D — 자리마다 무대가 어떻게 보이는지");
  await hold(page, 2500);
  await page
    .locator("button[aria-pressed]")
    .filter({ hasText: "2층 정면" })
    .click();
  await page.waitForTimeout(400);
  await caption(page, "⑥ 내 자리(2층 정면)에서 본 무대 · 가림 정도");
  await hold(page, 4000);

  // 7. AI 도우미
  await page.goto(BASE + "/chat", { waitUntil: "networkidle" });
  await caption(page, "⑦ AI 도우미 — 공공데이터로 답하고 출처를 보여 줌");
  await page.fill("#chat-input", "공연 끝나고 차로 가면 얼마나 기다려?");
  await hold(page, 1500);
  await page.keyboard.press("Enter");
  await page.waitForSelector("li .card", { timeout: 25000 }).catch(() => {});
  await hold(page, 4500);

  // 8. 생활체육 — 공지 펼치기
  await page.goto(BASE + "/local?tab=pool", { waitUntil: "networkidle" });
  await caption(page, "⑧ 생활체육 — 공지를 누르면 내용·이미지가 펼쳐짐");
  await hold(page, 1500);
  await page.locator("details summary").first().click();
  await page.waitForTimeout(1500);
  await hold(page, 3500);

  await browser.close();
  writeFileSync(join(DIR, "frames.json"), JSON.stringify(frames));
  execFileSync(
    "python",
    ["scripts/demo-gif.py", join(DIR, "frames.json"), "screenshots/demo.gif"],
    { stdio: "inherit" },
  );
}
void main();
