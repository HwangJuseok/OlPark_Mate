import { describe, expect, it } from "vitest";

describe("공원 주제 판정: 공연장·시설 이름 4개 언어, 거절은 분명할 때만", () => {
  it("공연장·시설·출입문 이름을 4개 언어로 알아본다", async () => {
    const { isOnTopic } = await import("@/lib/chat/guard");
    for (const q of [
      "オリンピックホールに一番近い駅はどこですか？",
      "离奥林匹克大厅最近的地铁站是哪个？",
      "Which station is closest to Olympic Hall?",
      "티켓링크 라이브 아레나 가는 길",
      "ウリ金融アートホールの場所",
      "水边舞台在哪里",
      "Where is the World Peace Gate?",
      "オリンピックプールの営業時間",
    ])
      expect(isOnTopic(q), q).toBe(true);
  });
  it("분명히 무관한 요청만 거절 대상, 애매하면 LLM", async () => {
    const { isClearlyOffTopic } = await import("@/lib/chat/guard");
    const { routeFor } = await import("@/lib/chat/routing");
    expect(isClearlyOffTopic("파이썬 코드 짜 줘")).toBe(true);
    expect(isClearlyOffTopic("Write a poem about love")).toBe(true);
    expect(isClearlyOffTopic("근처에 맛집 있어?")).toBe(false); // 애매 → LLM
    expect(routeFor("オリンピックホールに一番近い駅はどこですか？", true, true)).toBe("llm");
    expect(routeFor("근처에 맛집 있어?", true, true)).toBe("llm");
    expect(routeFor("파이썬 코드 짜 줘", true, true)).toBe("rules");
  });
});
