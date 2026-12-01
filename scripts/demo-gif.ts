/**
 * README용 시연 GIF(약 60초 분량, 휴대폰 화면) — 화면을 0.5초마다 찍어 이어 붙인다(GitHub README 에서 바로 재생되는 형식).
 * 흐름: 홈(AI에게 바로 묻기·다가오는 공연 — 2026-12-01 디자인 정돈 뒤) → 공연 선택(바텀시트) → 내 공연 여정 → 계단 없는 길 지도 → 좌석 시야 → 주차 위치 저장 → 출차 예보 → AI 도우미
 * 선행: 앱 실행(npm run build && node node_modules/next/dist/bin/next start -p 3000)
 * 사용: BASE_URL=http://localhost:3000 npx tsx scripts/demo-gif.ts   → screenshots/demo.gif (python + Pillow 로 합침)
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3101";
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
      "--mute-audio",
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
    title: string;
    venue?: string;
    schedule?: string;
  }[];
  const ev =
    evs.find((e) => e.venue === "kspodome" && e.schedule) ??
    evs.find((e) => e.schedule) ??
    evs[0];

  // 1. 홈 — 초록 영역(입력창 · 다가오는 공연 · 공연 고르기)
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.waitForTimeout(1200);
  await caption(page, "① 홈 — 바로 묻거나, 보러 갈 공연을 고르기");
  await hold(page, 3000);

  // 2. 오늘·다가오는 공연 고르기(바텀시트)
  await page.locator("section[aria-labelledby=goto-title] button[data-pick]").click();
  await page.waitForTimeout(600);
  await caption(page, "② 오늘·다가오는 공연 중에서 고르기(바텀시트)");
  await hold(page, 2500);
  const pick = page.locator("dialog[open] ul button", { hasText: ev.title.slice(0, 6) }).first();
  if (await pick.count()) await pick.click();
  else await page.locator("dialog[open] ul button").first().click();
  await page.waitForTimeout(600);
  const dateBtn = page.locator("dialog[open] button", { hasText: /\d{1,2}\.\s*\d{1,2}\./ }).first();
  if (await dateBtn.count()) await dateBtn.click();
  await page.waitForTimeout(800);

  // 3. 내 공연 여정 타임라인
  await page.waitForFunction(() => /© TMAP|OSM/.test(document.body.innerText), null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
  // 저장하면 초록 영역에 '내 공연' 행이 생기고 여정 카드(#myshow)는 그 아래 — 여정 카드로 내려간다
  await page.evaluate(() => document.getElementById("myshow")?.scrollIntoView({ block: "start" }));
  await page.waitForTimeout(400);
  await caption(page, "③ 내 공연 여정 — 도착 → 입장 → 좌석 → 공연 후");
  await hold(page, 3000);

  // 4. 계단 없는 길 지도
  await page.getByRole("switch", { name: /계단 없는 길/ }).first().click();
  await page.waitForTimeout(3500);
  await caption(page, "④ ♿ 계단 없는 길 — 엘리베이터에서 공연장까지 지도");
  await hold(page, 3500);
  await scrollBy(page, 600);
  await hold(page, 2000);

  // 5. 내 좌석 시야(3D)
  await page.goto(BASE + "/seats", { waitUntil: "load" });
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: /3D로 보기/ }).click();
  await page.waitForFunction(() => !!document.querySelector("canvas") && !document.querySelector("[aria-live] .animate-pulse"), null, { timeout: 180000 });
  await page.waitForTimeout(2500);
  await caption(page, "⑤ 내 좌석 시야 — 자리마다 무대가 어떻게 보이는지");
  await hold(page, 2500);
  await page.locator("button[aria-pressed]").filter({ hasText: "2층 정면" }).click();
  await page.waitForTimeout(400);
  await hold(page, 3000);

  // 6. 내 주차 위치 저장
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.waitForFunction(() => /© TMAP|OSM/.test(document.body.innerText), null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const pk = page.getByRole("button", { name: /내 주차 위치 저장/ });
  await pk.scrollIntoViewIfNeeded();
  await pk.click();
  await page.waitForTimeout(600);
  await caption(page, "⑥ 내 주차 위치 저장 — 이 휴대폰에만 저장");
  await hold(page, 2000);
  await page.getByLabel(/남2문/).check();
  await page.getByLabel(/메모/).fill("P5 기둥 옆");
  await hold(page, 1500);
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await page.waitForTimeout(800);
  const after = page.getByText(/저장한 주차 구역/).first();
  await after.scrollIntoViewIfNeeded().catch(() => {});
  await caption(page, "⑥ 공연 후 단계에 저장한 구역·가까운 출구가 표시됨");
  await hold(page, 3000);

  // 7. 출차 예보
  await page.getByRole("link", { name: /출차 예보 보기/ }).first().click();
  await page.waitForURL(/\/exit/);
  await page.waitForSelector(".recharts-surface", { timeout: 20000 }).catch(() => {});
  await caption(page, "⑦ 공연 끝나고 바로 vs 25분 뒤 — 출차 대기 예보");
  await hold(page, 3000);
  await scrollBy(page, 700);
  await hold(page, 2000);

  // 8. AI 도우미
  await page.goto(BASE + "/chat", { waitUntil: "load" });
  await page.waitForTimeout(800);
  await caption(page, "⑧ AI 도우미 — 공공데이터로 답하고 출처를 보여 줌");
  await page.fill("#chat-input", "공연 끝나고 차로 가면 얼마나 기다려?");
  await hold(page, 1500);
  await page.keyboard.press("Enter");
  await page.waitForSelector("li .card", { timeout: 25000 }).catch(() => {});
  await hold(page, 4500);

  await browser.close();
  writeFileSync(join(DIR, "frames.json"), JSON.stringify(frames));
  execFileSync(
    "python",
    ["scripts/demo-gif.py", join(DIR, "frames.json"), "screenshots/demo.gif"],
    { stdio: "inherit" },
  );
}
void main();
