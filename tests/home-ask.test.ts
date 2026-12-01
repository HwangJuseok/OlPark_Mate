import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chatHref } from "@/components/home/AskAi";

/**
 * 홈 첫 화면 'AI에게 바로 묻기'(2026-12-01): 입력 → /chat?q=… 로 이동 → ChatClient 가 initialQuery 를 바로 보낸다.
 * 실제 브라우저 흐름(입력·Enter·칩 → 이동 → 질문 말풍선 → 답)은 scripts/check-home-ask.ts 가 확인한다.
 */
const LANGS = ["ko", "en", "ja", "zh"] as const;
const msgs = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(readFileSync(`messages/${l}.json`, "utf8"))])) as Record<(typeof LANGS)[number], { journey: { ask: Record<string, string> } }>;

describe("질문 → AI 도우미 주소", () => {
  it("질문을 /chat?q= 로 인코딩하고 앞뒤 공백을 지운다", () => {
    expect(chatHref("  주차 어때요?  ")).toBe(`/chat?q=${encodeURIComponent("주차 어때요?")}`);
    expect(chatHref("A & B?")).toBe("/chat?q=A%20%26%20B%3F");
    const q = "地下鉄の駅からKSPO DOMEまで段差のない道は？";
    expect(decodeURIComponent(new URL(`https://x${chatHref(q)}`).searchParams.get("q")!)).toBe(q);
  });

  it("AI 도우미 화면은 q 를 initialQuery 로 받아 바로 보낸다", () => {
    const page = readFileSync("app/chat/page.tsx", "utf8");
    expect(page).toMatch(/initialQuery=\{q\}/);
    const client = readFileSync("components/chat/ChatClient.tsx", "utf8");
    expect(client).toMatch(/if \(initialQuery && !sentInitial\.current\)[\s\S]{0,80}void send\(initialQuery\)/);
  });
});

describe("홈 초록 영역(2026-12-01 정돈)", () => {
  const hero = readFileSync("components/home/GoToShow.tsx", "utf8");
  const card = readFileSync("components/myshow/MyShowCard.tsx", "utf8");

  it("제목 · 설명 한 줄 · 입력창 · 텍스트 링크 하나: 예시 칩·계단 없는 길 스위치는 홈에서 뺐고, 오늘 요약의 'AI 도우미에게 질문하기' 링크도 없다", () => {
    expect(hero).toMatch(/<AskAi \/>/);
    expect(hero).not.toMatch(/<Switch /);
    expect(readFileSync("components/home/AskAi.tsx", "utf8")).not.toMatch(/ex1|examples/);
    // 입력창 다음에 링크(보러 갈 공연 고르기 / 여정 보기)
    expect(hero.indexOf('t("pick")', hero.indexOf("<AskAi />"))).toBeGreaterThan(hero.indexOf("<AskAi />"));
    expect(hero.indexOf('t("journey")')).toBeGreaterThan(hero.indexOf("<AskAi />"));
    expect(readFileSync("app/page.tsx", "utf8")).not.toMatch(/home\.askAi/);
  });

  it("보내기 버튼은 입력창 안의 아이콘 버튼이고 이름(aria-label)이 '보내기'다", () => {
    const ask = readFileSync("components/home/AskAi.tsx", "utf8");
    expect(ask).toMatch(/type="submit"\s+aria-label=\{t\("send"\)\}/);
    expect(msgs.ko.journey.ask.send).toBe("보내기");
  });

  it("'내 공연' 저장 상태: 초록 영역이 숨지 않고 제목 = 공연 이름, 링크 = '여정 보기'(#myshow)로 바뀌며 입력창은 계속 하나만 있다", () => {
    expect(hero).not.toMatch(/if \(parseMyShow\(raw\)\) return null;/);
    expect(hero).toMatch(/\{mine \? mine\.title : t\("title"\)\}/);
    expect(hero).toMatch(/href="#myshow"/);
    expect(card).toMatch(/id="myshow"/);
    // 여정 카드에는 입력창을 따로 두지 않는다(홈 입력창은 초록 영역 하나)
    expect(card).not.toMatch(/<AskAi/);
  });

  it("4개 언어 문구: 입력창 라벨·자리표시·보내기와 초록 영역 설명(긴·짧은)·링크 두 개가 모두 있고, ko·en 자리표시는 정한 문구다", () => {
    for (const l of LANGS) {
      const a = msgs[l].journey.ask;
      const c = (msgs[l].journey as unknown as { cta: Record<string, string> }).cta;
      for (const k of ["label", "placeholder", "send"]) expect(a[k]?.length, `${l}.ask.${k}`).toBeGreaterThan(1);
      for (const k of ["title", "sub", "subShort", "pick", "journey"]) expect(c[k]?.length, `${l}.cta.${k}`).toBeGreaterThan(1);
      if (l !== "ko") expect(Object.values(a).join(" ") + Object.values(c).join(" ")).not.toMatch(/[가-힣]/);
    }
    expect(msgs.ko.journey.ask.placeholder).toBe("무엇이든 물어보세요");
    expect(msgs.en.journey.ask.placeholder).toBe("Ask anything");
  });
});
