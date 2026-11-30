/**
 * 키보드만으로 주요 흐름 + 오프라인 동작(최종 점검 2-6). 마우스 없이 Tab·Enter·Space·화살표만 쓴다.
 *  ① 홈 → '어떤 공연이에요?' → 공연 고르기 → 저장되고 홈에 여정 타임라인  ② 출차 예보: 공연장·출발 시각을 바꿔 결과 갱신  ③ 챗봇 질문  ④ 캘린더 날짜 선택
 *  ⑤ 서비스워커: 본 화면은 오프라인에서 다시 열리고, 안 본 화면은 오프라인 안내가 뜬다
 * 사용: BASE_URL=http://localhost:3101 npx tsx scripts/audit-keyboard.ts    (TMAP_DISABLE=1 로 띄운 로컬 서버)
 */
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3101";
const bad: string[] = [];
const ok = (c: boolean, m: string) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) bad.push(m); };
/** Tab 을 눌러 가며 조건에 맞는 요소에 포커스가 갈 때까지(최대 n번). 포커스 표시(outline/ring)가 보이는지도 본다 */
async function tabTo(page: Page, match: (info: { tag: string; text: string; id: string; type: string; href: string; label: string }) => boolean, n = 60) {
  for (let i = 0; i < n; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => { const e = document.activeElement as HTMLElement | null; const cs = e ? getComputedStyle(e) : null; return { tag: e?.tagName ?? "", text: (e?.innerText ?? "").replace(/\s+/g, " ").slice(0, 60), id: e?.id ?? "", type: (e as HTMLInputElement | null)?.type ?? "", href: (e as HTMLAnchorElement | null)?.getAttribute?.("href") ?? "", label: e?.getAttribute("aria-label") ?? "", ring: !!cs && (cs.outlineStyle !== "none" || cs.boxShadow !== "none") }; });
    if (match(info)) return { ...info, tabs: i + 1 };
  }
  return null;
}

async function main() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "ko-KR" });
  await ctx.addCookies([{ name: "olpark_locale", value: "ko", url: BASE }]);
  const page = await ctx.newPage();

  // ① 홈 → 공연 선택 → 여정
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  const btn = await tabTo(page, (i) => i.tag === "BUTTON" && /어떤 공연/.test(i.text));
  ok(!!btn, `① 홈: Tab ${btn?.tabs ?? "-"}번으로 '어떤 공연이에요?' 버튼에 닿음(포커스 표시 ${btn?.ring})`);
  await page.keyboard.press("Enter");
  await page.waitForSelector("dialog[open], [role=dialog]", { timeout: 8000 }).catch(() => null);
  ok((await page.locator("dialog[open], [role=dialog]").count()) > 0, "① Enter 로 공연 선택 창이 열림");
  const pick = await tabTo(page, (i) => (i.tag === "BUTTON" || i.tag === "A") && /\d{1,2}[./월]\s?\d{1,2}|콘서트|공연|LEGACY|CONCERT/i.test(i.text) && !/닫기|취소|어떤 공연/.test(i.text), 30);
  ok(!!pick, `① 창 안에서 Tab 으로 공연 항목에 닿음: ${pick?.text ?? "-"}`);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1500);
  // 날짜가 여러 개면 창이 남아 날짜를 한 번 더 고른다(Tab·Tab·Enter — scripts/a11y.ts 와 같은 순서). 고르면 '내 공연'이 이 기기에 저장되고 홈에 여정이 뜬다
  if (await page.locator("dialog[open]").count()) { await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await page.keyboard.press("Enter"); await page.waitForTimeout(1500); }
  const saved = await page.evaluate(() => !!localStorage.getItem("olpark_myshow"));
  const timeline = /1\. 도착|도착\s|입장 게이트/.test(await page.locator("main").innerText());
  ok(saved && timeline, `① 키보드만으로 공연 저장(${saved}) → 홈에 여정 타임라인 표시(${timeline})`);
  await page.keyboard.press("Escape").catch(() => null);

  // ② 출차 예보: 공연장 select 를 화살표로 바꾸고 결과가 갱신되는지
  await page.goto(BASE + "/exit?venue=kspodome", { waitUntil: "networkidle" });
  const before = (await page.locator("main").innerText()).match(/대기 (\d+)분/g)?.join(",") ?? "";
  const sel = await tabTo(page, (i) => i.tag === "SELECT" && /KSPO|DOME|올림픽홀|아레나/.test(i.text));
  ok(!!sel, `② 출차: Tab ${sel?.tabs ?? "-"}번으로 공연장 선택 상자에 닿음`);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(2500);
  const venueNow = await page.evaluate(() => (document.activeElement as HTMLSelectElement).value);
  const after = (await page.locator("main").innerText()).match(/대기 (\d+)분/g)?.join(",") ?? "";
  ok(venueNow !== "kspodome" && !!after, `② 화살표로 공연장 변경(${venueNow}) → 결과 표시(${before} → ${after})`);
  const slider = await tabTo(page, (i) => i.type === "range", 20);
  ok(!!slider, "② 출발 시각 슬라이더에 Tab 으로 닿음");
  await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(1500);
  ok(/종료 \d+분 뒤|끝나고|출구 도착/.test(await page.locator("main").innerText()), "② 화살표로 출발 시각을 바꾼 뒤에도 결과가 보임");

  // ③ 챗봇: 입력 → Enter → 답
  await page.goto(BASE + "/chat", { waitUntil: "networkidle" });
  const input = await tabTo(page, (i) => i.id === "chat-input" || i.tag === "TEXTAREA" || (i.tag === "INPUT" && i.type === "text"));
  ok(!!input, `③ 챗봇: Tab ${input?.tabs ?? "-"}번으로 입력창에 닿음`);
  await page.keyboard.type("화장실 어디 있어요?");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => /화장실 \d+곳|곳이 있어요|화장실/.test((document.querySelector("main") as HTMLElement).innerText.split("화장실 어디 있어요?").pop() ?? ""), null, { timeout: 30000 }).catch(() => null);
  const chatText = (await page.locator("main").innerText()).split("화장실 어디 있어요?").pop() ?? "";
  ok(/화장실/.test(chatText) && /출처|한국체육산업개발|국민체육진흥공단/.test(chatText), `③ Enter 로 질문 → 답과 출처가 보임: ${chatText.replace(/\s+/g, " ").slice(0, 70)}`);

  // ④ 캘린더: Tab 으로 날짜 칸 → Enter → 그날 상세
  await page.goto(BASE + "/calendar?month=2026-12", { waitUntil: "networkidle" });
  const day = await tabTo(page, (i) => i.tag === "A" && /day=2026-12-12/.test(i.href), 80);
  ok(!!day, `④ 캘린더: Tab ${day?.tabs ?? "-"}번으로 12월 12일 칸에 닿음(라벨 "${day?.label}")`);
  await page.keyboard.press("Enter");
  await page.waitForURL(/day=2026-12-12/, { timeout: 15000 }).catch(() => null);
  await page.waitForLoadState("networkidle");
  ok(/day=2026-12-12/.test(page.url()) && (await page.locator('a[aria-current="date"]').getAttribute("aria-label"))?.startsWith("2026-12-12") === true, "④ Enter 로 날짜 선택 → 그 날이 선택 표시");

  // ⑤ 오프라인: 서비스워커가 본 화면을 다시 보여 주고, 안 본 화면은 오프라인 안내
  const p2 = await ctx.newPage();
  await p2.goto(BASE + "/", { waitUntil: "networkidle" });
  await p2.evaluate(async () => { await navigator.serviceWorker.ready; });
  await p2.reload({ waitUntil: "networkidle" }); // 서비스워커가 잡은 뒤 한 번 더 받아 캐시에 넣는다
  await p2.goto(BASE + "/calendar", { waitUntil: "networkidle" });
  await ctx.setOffline(true);
  const r1 = await p2.goto(BASE + "/calendar", { waitUntil: "domcontentloaded" }).catch(() => null);
  ok(!!r1 && /붐빔 캘린더/.test(await p2.locator("body").innerText()), "⑤ 오프라인: 방금 본 캘린더가 캐시에서 열림");
  const r2 = await p2.goto(BASE + "/local?tab=library", { waitUntil: "domcontentloaded" }).catch(() => null);
  const offText = r2 ? (await p2.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 80) : "(열리지 않음)";
  ok(!!r2 && /오프라인|인터넷|offline/i.test(offText), `⑤ 오프라인: 안 본 화면은 오프라인 안내 — ${offText}`);
  await ctx.setOffline(false);
  const swv = await p2.evaluate(async () => (await caches.keys()).join(","));
  ok(/^olpark-v\d+$/.test(swv), `⑤ 캐시 이름 ${swv}(버전이 바뀌면 activate 에서 옛 캐시 삭제, 온라인은 네트워크 우선)`);
  await browser.close();
  console.log(bad.length ? `\n문제 ${bad.length}건` : "\n키보드·오프라인 점검 모두 통과");
  process.exit(bad.length ? 1 : 0);
}
void main();
