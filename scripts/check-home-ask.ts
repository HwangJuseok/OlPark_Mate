/**
 * 홈 'AI에게 바로 묻기' 흐름 점검 — 실제 브라우저(Playwright)에서
 *  ① 입력창에 질문을 쓰고 Enter → /chat?q=… 로 이동 → 같은 질문이 사용자 말풍선으로 보내지고 → 답(출처 포함)이 온다
 *  ② (2026-12-01 정돈) 예시 칩이 없고, 보내기 버튼이 입력창 안 오른쪽에 있으며, 아래 텍스트 링크 '보러 갈 공연 고르기'가 공연 선택 창을 연다
 *  ③ 좁은 화면(390px)에서 입력창·보내기·링크가 가로로 넘치지 않는지
 * 선행: npm run build && npx next start -p 3101 (실제 키로 답을 받으려면 .env)
 * 사용: BASE_URL=http://localhost:3101 npx tsx scripts/check-home-ask.ts [--langs=ko,en] [--no-chips] [--no-myshow]
 *  ④ '내 공연'을 저장한 상태: 초록 영역의 공연 행(좁은 화면)이 저장한 공연 + '여정 보기'(#myshow)이고 입력창 1개로 같은 흐름으로 답하는지
 *  ⑤ '다가오는 공연' 행을 누르면 공연 선택 흐름이 열린다(날짜가 여럿이면 날짜 고르기 시트, 하나면 바로 '내 공연' 저장)
 *  ⑥ 주차 현황 카드 '자세히': 처음엔 aria-expanded=false·근거 숨김, 누르면 true·근거 보임, 다시 누르면 닫힘
 * 하나라도 실패하면 종료 코드 1. 답은 앞 140자만 출력한다.
 */
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3101";
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
const LANGS = (arg("langs") ?? "ko,en,ja,zh").split(",") as ("ko" | "en" | "ja" | "zh")[];
const CHIPS = !process.argv.includes("--no-chips");
const MYSHOW_CHECK = !process.argv.includes("--no-myshow");
/** '내 공연' 저장값(scripts/screenshots.ts 와 같은 공연) */
const MYSHOW = JSON.stringify({ id: "PF297746", title: "[서울] 2026 이승철 40주년 콘서트 [THE VOICE: LEE SEUNG CHUL]", venue: "kspodome", venueName: "KSPO DOME(체조경기장)", startDate: "2026-12-04", endDate: "2026-12-06", schedule: "금요일(19:00), 토요일 ~ 일요일(16:00)", runtimeMin: 120, date: "2026-12-04" });
const TYPED: Record<string, string> = { ko: "올림픽공원 주차장 지금 붐벼요?", en: "Is the Olympic Park parking busy now?", ja: "オリンピック公園の駐車場は今混んでいますか？", zh: "奥林匹克公园停车场现在拥挤吗？" };

// 챗봇은 IP 당 분당 8회(lib/chat/guard.ts) — 질문 사이에 8초를 둔다. 제한에 걸린 답은 실패로 센다
const GAP_MS = 8000;
const RATE_LIMITED = /요청이 너무 많|Too many requests|多すぎ|请求过多/i;
const pause = () => new Promise((r) => setTimeout(r, GAP_MS));
let bad = 0;
const fail = (m: string) => {
  bad++;
  console.log(`  ✗ ${m}`);
};

async function waitReply(page: Page, q: string) {
  await page.waitForURL(/\/chat\?q=/, { timeout: 15000 });
  const url = new URL(page.url());
  if (url.searchParams.get("q") !== q) fail(`주소의 q 가 질문과 다름: ${url.searchParams.get("q")}`);
  const user = page.locator("ol[aria-live] > li").first();
  await user.waitFor({ timeout: 15000 });
  if ((await user.innerText()).trim() !== q) fail(`사용자 말풍선이 질문과 다름: ${await user.innerText()}`);
  const reply = page.locator("ol[aria-live] > li").nth(1).locator("div").first();
  await reply.waitFor({ timeout: 90000 });
  await page.waitForFunction(() => document.querySelector("ol[aria-live]")?.getAttribute("aria-busy") === "false", null, { timeout: 90000 });
  const text = (await reply.innerText()).replace(/\s+/g, " ").trim();
  if (text.length < 20 || text === "⚠" || RATE_LIMITED.test(text)) {
    fail(`답이 비었거나 오류: ${text}`);
    return `(실패) ${text}`;
  }
  return text;
}

async function main() {
  const browser = await chromium.launch();
  const host = new URL(BASE).hostname;
  for (const lang of LANGS) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.addCookies([{ name: "olpark_locale", value: lang, domain: host, path: "/" }]);
    const page = await ctx.newPage();
    console.log(`[${lang}]`);
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    const input = page.locator('form[role="search"] input[name="q"]');
    await input.waitFor({ timeout: 15000 });
    // ③ 좁은 화면 넘침
    const over = await page.evaluate(() => {
      const els = [...document.querySelectorAll('form[role="search"], form[role="search"] *, #goto-title ~ button, #goto-title ~ a')];
      return els.filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.tagName + ":" + (e.textContent ?? "").slice(0, 20));
    });
    if (over.length) fail(`390px 에서 가로로 넘침: ${over.join(", ")}`);
    else console.log("  ✓ 390px 넘침 없음");
    // ① 입력 → Enter
    const q = TYPED[lang];
    await pause();
    await input.fill(q);
    await input.press("Enter");
    console.log(`  ✓ 입력 '${q}' → ${(await waitReply(page, q)).slice(0, 140)}`);
    // ② 칩 없음 · 보내기 버튼이 입력창 안 · 텍스트 링크가 공연 선택 창을 연다
    if (CHIPS) {
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      const chips = await page.locator('form[role="search"] + ul a').count();
      if (chips !== 0) fail(`예시 칩이 남아 있음: ${chips}`);
      const inside = await page.evaluate(() => {
        const i = document.querySelector('form[role="search"] input')!.getBoundingClientRect();
        const b = document.querySelector('form[role="search"] button[type="submit"]')!.getBoundingClientRect();
        return b.left >= i.left && b.right <= i.right + 0.5 && b.top >= i.top && b.bottom <= i.bottom + 0.5 && Math.round(i.height);
      });
      if (!inside) fail("보내기 버튼이 입력창 안에 있지 않음");
      await page.locator("section[aria-labelledby=goto-title] button[aria-haspopup=dialog]").click();
      const opened = await page.locator("dialog[open]").count();
      if (!opened) fail("'보러 갈 공연 고르기'가 선택 창을 열지 않음");
      console.log(`  ✓ 칩 0개 · 보내기 버튼 입력창 안(높이 ${inside}px) · 링크 → 공연 선택 창 ${opened ? "열림" : "안 열림"}`);
      // ⑤ 다가오는 공연 행
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      const rowBtn = page.locator('[data-feature="row"] button');
      if (await rowBtn.count()) {
        const name = await rowBtn.getAttribute("aria-label");
        const h = await rowBtn.evaluate((e) => Math.round(e.getBoundingClientRect().height));
        await rowBtn.click();
        await page.waitForTimeout(500);
        const dlgOpen = await page.locator("dialog[open]").count();
        const saved = await page.evaluate(() => !!localStorage.getItem("olpark_myshow"));
        if (!dlgOpen && !saved) fail("'다가오는 공연' 행이 공연 선택 흐름을 열지 않음");
        if (h < 56) fail(`행 높이 ${h}px(56px 이상이어야 함)`);
        console.log(`  ✓ 다가오는 공연 행(높이 ${h}px, 이름 '${name}') → ${dlgOpen ? "날짜 고르기 시트" : "내 공연 저장"}`);
        await page.evaluate(() => localStorage.removeItem("olpark_myshow"));
      } else console.log("  · 다가오는 공연 없음(행 숨김)");
      // ⑥ 주차 카드 '자세히'
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      const fold = page.locator("#parking button[aria-expanded]").first();
      if (await fold.count()) {
        const region = page.locator(`[id="${await fold.getAttribute("aria-controls")}"]`);
        const a0 = await fold.getAttribute("aria-expanded");
        const v0 = await region.isVisible();
        await fold.click();
        const a1 = await fold.getAttribute("aria-expanded");
        const v1 = await region.isVisible();
        await fold.click();
        const a2 = await fold.getAttribute("aria-expanded");
        if (a0 !== "false" || v0 || a1 !== "true" || !v1 || a2 !== "false") fail(`주차 '자세히' 동작 이상: ${a0}/${v0} → ${a1}/${v1} → ${a2}`);
        else console.log("  ✓ 주차 '자세히': 닫힘(숨김) → 열림(보임) → 닫힘");
      }
    }
    await ctx.close();
  }
  // ④ '내 공연' 저장 상태: 초록 영역이 여정 카드로 바뀌어도 입력창이 하나 있고 같은 흐름으로 답한다
  if (MYSHOW_CHECK) {
    for (const lang of LANGS) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
      await ctx.addCookies([{ name: "olpark_locale", value: lang, domain: host, path: "/" }]);
      await ctx.addInitScript((v) => localStorage.setItem("olpark_myshow", v), MYSHOW);
      const page = await ctx.newPage();
      console.log(`[${lang} · 내 공연 저장]`);
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await page.locator('[aria-labelledby="myshow-title"]').waitFor({ timeout: 15000 });
      const forms = await page.locator('form[role="search"]').count();
      if (forms !== 1) fail(`입력창이 ${forms}개(1개여야 함)`);
      const row = page.locator('[data-feature="row"] a[href="#myshow"]');
      const rowName = (await row.count()) ? await row.getAttribute("aria-label") : null;
      if (!rowName?.includes(JSON.parse(MYSHOW).title)) fail(`공연 행이 저장한 공연을 보이지 않음: ${rowName}`);
      const input = page.locator('form[role="search"] input[name="q"]');
      const q = TYPED[lang];
      await pause();
      await input.fill(q);
      await input.press("Enter");
      console.log(`  ✓ 행 = 저장한 공연('${rowName}') · 입력창 ${forms}개, 입력 '${q}' → ${(await waitReply(page, q)).slice(0, 140)}`);
      await ctx.close();
    }
  }
  await browser.close();
  console.log(bad ? `실패 ${bad}건` : "모두 통과");
  process.exit(bad ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
