/**
 * README·기획서용 화면 캡처 + 접근성 자동 점검.
 * 선행: 앱 실행 (npm run build && node node_modules/next/dist/bin/next start -p 3000)
 * 사용: BASE_URL=http://localhost:3000 npx tsx --env-file=.env scripts/screenshots.ts
 * 결과: screenshots/<lang>/<page>.png (웹사이트 폭 1280px, 전체 페이지), docs/a11y-report.md
 * 좌석 시야는 3D(WebGL)를 불러와 대표 자리를 고른 뒤 전체 보기로 돌아온 모습(시야 색 좌석 + 설명)을 찍는다.
 */
import AxeBuilder from "@axe-core/playwright";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const WIDTH = 1280;
const ADMIN = createHash("sha256")
  .update(`olpark:${process.env.ADMIN_PASSWORD || "olpark2026"}`)
  .digest("hex")
  .slice(0, 32);
/** maxH: 아주 긴 화면(유실물 52건 목록, 운영자 대시보드, 개발자 안내)은 위쪽만 잘라 README 표에서 읽히게 */
const PAGES: {
  name: string;
  path: string;
  chat?: boolean;
  seats?: boolean;
  maxH?: number;
}[] = [
  { name: "01-home", path: "/" },
  { name: "02-chat", path: "/chat", chat: true },
  { name: "03-exit", path: "/exit" },
  { name: "04-calendar", path: "/calendar?month=2026-10&day=2026-10-03" },
  { name: "05-seats", path: "/seats", seats: true },
  { name: "06-lost", path: "/lost?q=wallet", maxH: 1300 },
  { name: "07-local", path: "/local?tab=pool&q=%EC%88%98%EC%98%81" },
  { name: "08-admin", path: "/admin?date=2025-11-24", maxH: 1500 },
  { name: "09-developers", path: "/developers", maxH: 1500 },
];
const CHAT_Q: Record<string, string> = {
  ko: "공연 끝나고 차로 가면 얼마나 기다려?",
  en: "How long is the wait to drive out after a concert?",
};
const SEAT_TEXT: Record<string, { load: RegExp; rep: string; back: string }> = {
  ko: { load: /3D로 보기/, rep: "2층 정면", back: "전체 보기로 돌아가기" },
  en: { load: /in 3D/, rep: "2F center", back: "Back to overview" },
};

async function main() {
  const browser = await chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  const a11y: string[] = [
    "# 접근성 자동 점검 (axe-core, WCAG 2.1 A/AA)",
    "",
    `- 대상: ${BASE} · 웹 ${WIDTH}×800 · ${new Date().toISOString()}`,
    "",
    "| 언어 | 화면 | 위반 규칙 수 | 상세 |",
    "|---|---|---|---|",
  ];
  for (const lang of ["ko", "en"]) {
    mkdirSync(`screenshots/${lang}`, { recursive: true });
    // 예전 이름의 캡처(화면 순서가 바뀜)는 지운다
    for (const f of readdirSync(`screenshots/${lang}`))
      if (f.endsWith(".png") && !PAGES.some((p) => `${p.name}.png` === f))
        rmSync(`screenshots/${lang}/${f}`);
    const ctx = await browser.newContext({
      viewport: { width: WIDTH, height: 800 },
      deviceScaleFactor: 1,
      locale: lang === "ko" ? "ko-KR" : "en-US",
    });
    await ctx.addCookies([
      { name: "olpark_locale", value: lang, url: BASE },
      {
        name: "olpark_admin",
        value: ADMIN,
        domain: new URL(BASE).hostname,
        path: "/admin",
      },
    ]);
    for (const pg of PAGES) {
      const page: Page = await ctx.newPage();
      // 채팅창은 화면 높이에 맞춰지므로 조금 높은 창으로
      if (pg.chat) await page.setViewportSize({ width: WIDTH, height: 1100 });
      await page.goto(BASE + pg.path, { waitUntil: "networkidle" });
      if (pg.chat) {
        await page.fill("#chat-input", CHAT_Q[lang]);
        await page.keyboard.press("Enter");
        await page
          .waitForSelector("li .card", { timeout: 20000 })
          .catch(() => {});
        await page.waitForTimeout(800);
        // 새 메시지로 맨 아래까지 내려간 대화 상자를 처음(질문)부터 보이게
        await page.evaluate(() =>
          document.querySelectorAll<HTMLElement>("main *").forEach((e) => {
            if (
              e.scrollHeight > e.clientHeight + 4 &&
              getComputedStyle(e).overflowY === "auto"
            )
              e.scrollTop = 0;
          }),
        );
        await page.waitForTimeout(300);
      }
      if (pg.seats) {
        const s = SEAT_TEXT[lang];
        await page.getByRole("button", { name: s.load }).click();
        await page.waitForFunction(
          () =>
            !!document.querySelector("canvas") &&
            !document.querySelector("[aria-live] .animate-pulse"),
          null,
          { timeout: 180000 },
        );
        await page.waitForTimeout(2500);
        await page
          .locator("button[aria-pressed]")
          .filter({ hasText: s.rep })
          .click();
        await page.waitForTimeout(1800);
        await page.getByRole("button", { name: s.back }).click();
        await page.waitForTimeout(1800);
      }
      if (pg.name === "03-exit")
        await page
          .waitForSelector(".recharts-surface", { timeout: 15000 })
          .catch(() => {});
      await page.waitForTimeout(400);
      // 전체 페이지 캡처 시 고정 헤더·하단 탭이 중간에 겹치지 않도록 정적 배치
      await page.addStyleTag({
        content:
          "nav[aria-label=main]{position:static!important} header{position:static!important} form.sticky{position:static!important} .pb-safe{padding-bottom:1rem!important}",
      });
      const fullH = await page.evaluate(
        () => document.documentElement.scrollHeight,
      );
      await page.screenshot({
        path: `screenshots/${lang}/${pg.name}.png`,
        fullPage: true,
        ...(pg.maxH && fullH > pg.maxH
          ? { clip: { x: 0, y: 0, width: WIDTH, height: pg.maxH } }
          : {}),
      });
      const res = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      a11y.push(
        `| ${lang} | ${pg.path} | ${res.violations.length} | ${res.violations.map((v) => `${v.id}(${v.nodes.length})`).join(", ") || "—"} |`,
      );
      console.log(
        lang,
        pg.name,
        "violations:",
        res.violations.map((v) => v.id).join(",") || "none",
      );
      await page.close();
    }
    await ctx.close();
  }
  await mobile(browser);
  await browser.close();
  writeFileSync("docs/a11y-report.md", a11y.join("\n") + "\n");
}

/** README 첫머리용 휴대폰 화면 4장(390×844, 2배 해상도, 첫 화면만): 홈 · 출차 예보 · 좌석 1인칭 시야 · AI 도우미 → screenshots/mobile */
async function mobile(browser: Awaited<ReturnType<typeof chromium.launch>>) {
  mkdirSync("screenshots/mobile", { recursive: true });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "ko-KR",
  });
  await ctx.addCookies([{ name: "olpark_locale", value: "ko", url: BASE }]);
  const shot = async (
    name: string,
    path: string,
    prep?: (p: Page) => Promise<void>,
  ) => {
    const page = await ctx.newPage();
    await page.goto(BASE + path, { waitUntil: "networkidle" });
    if (prep) await prep(page);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `screenshots/mobile/${name}.png` });
    await page.close();
    console.log("mobile", name);
  };
  await shot("1-home", "/");
  await shot("2-exit", "/exit", async (p) => {
    await p
      .waitForSelector(".recharts-surface", { timeout: 15000 })
      .catch(() => {});
  });
  await shot("3-seats", "/seats", async (p) => {
    const s = SEAT_TEXT.ko;
    await p.getByRole("button", { name: s.load }).click();
    await p.waitForFunction(
      () =>
        !!document.querySelector("canvas") &&
        !document.querySelector("[aria-live] .animate-pulse"),
      null,
      { timeout: 180000 },
    );
    await p.waitForTimeout(2500);
    await p.locator("button[aria-pressed]").filter({ hasText: s.rep }).click();
    await p.waitForTimeout(2500);
    await p.evaluate(() => window.scrollTo(0, 0));
  });
  await shot("4-chat", "/chat", async (p) => {
    await p.fill("#chat-input", CHAT_Q.ko);
    await p.keyboard.press("Enter");
    await p.waitForSelector("li .card", { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(800);
  });
  await ctx.close();
}
void main();
