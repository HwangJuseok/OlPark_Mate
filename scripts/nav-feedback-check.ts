/**
 * 화면 전환 피드백 점검(D-073) — 주요 링크를 누른 뒤 200ms 안에 상단 진행 표시줄 또는 스켈레톤(loading.tsx)이 보이는지 Playwright 로 확인한다.
 *  - 네트워크를 느리게(지연 300ms, 1.6Mbps) 해서 전환이 200ms 넘게 걸리게 만든 뒤, 페이지 안 MutationObserver 로
 *    click 시각 → 진행 표시줄(pending) 시각 → 스켈레톤 시각을 같은 시계(performance.now)로 잰다(드라이버 왕복 지연이 끼지 않게).
 *  - ko·en 모바일 폭(390px)에서 하단 탭 4개 + 홈 바로가기 2개. 스켈레톤이 보이는 순간 캡처(screenshots/_tmp, 커밋하지 않음).
 * 선행: npm run build && npx next start -p 3101
 * 사용: BASE_URL=http://localhost:3101 npx tsx scripts/nav-feedback-check.ts   (하나라도 200ms 를 넘으면 종료 코드 1)
 */
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3101";
const LIMIT_MS = 200;
const TARGETS = ["/exit", "/calendar", "/chat", "/more", "/lost", "/seats"];
const OUT = "screenshots/_tmp";

type Fb = { click: number; bar: number; skel: number };
declare global {
  interface Window {
    __fb: Fb;
  }
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const rows: string[] = [];
  let bad = 0;
  for (const lang of ["ko", "en"] as const) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: lang === "ko" ? "ko-KR" : "en-US" });
    const host = new URL(BASE).hostname;
    await ctx.addCookies([{ name: "olpark_locale", value: lang, domain: host, path: "/" }]);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 300, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    for (const target of TARGETS) {
      await page.goto(`${BASE}/`, { waitUntil: "load" });
      // 느린 망에서는 load 뒤에도 JS 내려받기·hydration 이 수 초 걸린다. 그 전의 클릭은 보통 링크 이동(전체 새로고침)이라 SPA 전환이 아니다
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(1000);
      const link = page.locator(`a[href="${target}"]:visible`).first();
      if (!(await link.count())) {
        rows.push(`| ${lang} | ${target} | 링크 없음 | | | |`);
        continue;
      }
      await page.evaluate(() => {
        window.__fb = { click: 0, bar: 0, skel: 0 };
        document.addEventListener("click", () => (window.__fb.click = performance.now()), true);
        // (tsx 가 이름 있는 함수에 __name 헬퍼를 끼워 넣어 브라우저에서 깨지므로 변수에 담지 않고 바로 넘긴다)
        new MutationObserver(() => {
          if (!window.__fb.bar && document.querySelector('[data-nav-progress][data-state="pending"]')) window.__fb.bar = performance.now();
          if (!window.__fb.skel && document.querySelector("[data-loading-skeleton]")) window.__fb.skel = performance.now();
        }).observe(document.documentElement, { subtree: true, childList: true, attributes: true });
      });
      await link.scrollIntoViewIfNeeded();
      const t0 = Date.now();
      await link.click();
      // 스켈레톤이 보이는 순간 캡처(새 화면이 빨리 오면 캡처는 건너뛴다)
      try {
        await page.waitForSelector("[data-loading-skeleton]", { timeout: 1500, state: "attached" });
        await page.screenshot({ path: `${OUT}/loading-${lang}-${target.replace(/\//g, "") || "home"}.png` });
      } catch {
        /* 전환이 빨라 스켈레톤이 안 보였음 */
      }
      await page.waitForURL((u) => u.pathname === target, { timeout: 30000 }).catch(() => {});
      await page.waitForSelector("[data-loading-skeleton]", { state: "detached", timeout: 30000 }).catch(() => {});
      const done = Date.now() - t0;
      const fb = await page.evaluate(() => window.__fb as Fb | undefined);
      if (!fb) {
        // window.__fb 가 사라졌으면 전체 새로고침(hydration 전 클릭) — 브라우저 자체 로딩 표시가 뜨므로 판정 대상이 아니다
        rows.push(`| ${lang} | ${target} | (전체 새로고침) | | ${done} | — |`);
        continue;
      }
      const bar = fb.bar ? Math.round(fb.bar - fb.click) : null;
      const skel = fb.skel ? Math.round(fb.skel - fb.click) : null;
      const first = Math.min(bar ?? Infinity, skel ?? Infinity);
      const ok = first <= LIMIT_MS;
      if (!ok) bad++;
      rows.push(`| ${lang} | ${target} | ${bar ?? "—"} | ${skel ?? "—"} | ${done} | ${ok ? "통과" : "실패"} |`);
    }
    await ctx.close();
  }
  await browser.close();
  console.log("| 언어 | 경로 | 진행 표시줄(ms) | 스켈레톤(ms) | 전환 완료(ms) | 200ms 안 |");
  console.log("|---|---|---|---|---|---|");
  for (const r of rows) console.log(r);
  console.log(bad ? `${bad}건이 ${LIMIT_MS}ms 를 넘음` : `모두 ${LIMIT_MS}ms 안에 반응 (${rows.length}건)`);
  process.exit(bad ? 1 : 0);
}
void main();
