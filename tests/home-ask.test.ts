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

describe("홈 초록 영역", () => {
  it("두 주 행동 버튼 아래 줄에 입력창을 두고, 오늘 요약의 'AI 도우미에게 질문하기' 링크는 뺐다", () => {
    const hero = readFileSync("components/home/GoToShow.tsx", "utf8");
    expect(hero.indexOf("<AskAi />")).toBeGreaterThan(hero.indexOf("<Switch "));
    expect(readFileSync("app/page.tsx", "utf8")).not.toMatch(/home\.askAi/);
  });

  it("'내 공연' 저장 상태: 초록 영역이 여정 카드로 바뀌어도 그 아래 초록 면에 같은 입력창·칩을 그린다", () => {
    const card = readFileSync("components/myshow/MyShowCard.tsx", "utf8");
    expect(card).toMatch(/<AskAi standalone \/>/);
    // 여정 카드 섹션 뒤(같은 반환 안)에 있다
    expect(card.indexOf("<AskAi standalone />")).toBeGreaterThan(card.indexOf('aria-labelledby="myshow-title"'));
    // 저장한 공연이 없을 때만 보이는 GoToShow 와 저장했을 때만 보이는 MyShowCard 가 둘 다 입력창을 갖는다 → 어느 상태든 홈에 입력창이 하나 있다
    expect(readFileSync("components/home/GoToShow.tsx", "utf8")).toMatch(/if \(parseMyShow\(raw\)\) return null;/);
    expect(card).toMatch(/if \(!s\) return null;/);
  });

  it("4개 언어 문구: 라벨·자리표시·보내기·예시 칩 3개가 모두 있고, ko·en 자리표시는 정한 문구다", () => {
    for (const l of LANGS) {
      const a = msgs[l].journey.ask;
      for (const k of ["label", "placeholder", "send", "examples", "ex1", "ex2", "ex3"]) expect(a[k]?.length, `${l}.${k}`).toBeGreaterThan(1);
      if (l !== "ko") expect(Object.values(a).join(" ")).not.toMatch(/[가-힣]/);
    }
    expect(msgs.ko.journey.ask.placeholder).toBe("무엇이든 물어보세요 — 주차, 계단 없는 길, 출차 시간…");
    expect(msgs.en.journey.ask.placeholder).toBe("Ask anything — parking, step-free route, when to leave…");
  });
});
