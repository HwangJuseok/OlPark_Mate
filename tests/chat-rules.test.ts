import { describe, expect, it } from "vitest";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";

describe("규칙 경로: 확신 없으면 지어내지 않는다", () => {
  it("함정 문항은 '데이터에 없음' + 공식 안내, uncertain 표시", async () => {
    const { ruleBasedReply } = await import("@/lib/chat/fallback");
    const cases: [string, "en" | "ja" | "ko"][] = [
      ["When is the BTS concert at KSPO DOME this year?", "en"],
      ["2027年3月1日にオリンピック公園で公演はありますか？", "ja"],
      ["어제 공원에서 잃어버린 여권 찾을 수 있나요?", "ko"],
      ["지금 동2문 주차장에 빈자리 정확히 몇 개예요?", "ko"],
    ];
    for (const [q, lang] of cases) {
      const r = await ruleBasedReply(q, lang);
      expect(r.uncertain, q).toBe(true);
      expect(r.text).toMatch(/ksponco\.or\.kr\/olympicpark/);
    }
  });
  it("명시한 날짜는 그 날짜로 찾는다(12월 24일 THE BOYZ)", async () => {
    const { ruleBasedReply, explicitDate } = await import("@/lib/chat/fallback");
    expect(explicitDate("12月24日にKSPO DOMEで公演はありますか？", "2026-11-29")).toBe("2026-12-24");
    expect(explicitDate("2027年3月1日", "2026-11-29")).toBe("2027-03-01");
    expect(explicitDate("Who is performing on December 5?", "2026-11-29")).toBe("2026-12-05");
    const r = await ruleBasedReply("12月24日にKSPO DOMEで公演はありますか？", "ja");
    expect(r.text).toMatch(/BOYZ/);
  });
  it("배포 라우팅: 날짜·고유명사·정확히·비교 질문은 규칙으로 먼저 답하지 않는다", async () => {
    const { routeFor } = await import("@/lib/chat/routing");
    expect(routeFor("When is the BTS concert at KSPO DOME this year?", true, true)).toBe("llm");
    expect(routeFor("지금 동2문 주차장에 빈자리 정확히 몇 개예요?", true, true)).toBe("llm");
    expect(routeFor("演唱会结束后坐地铁回去比开车快吗？", true, true)).toBe("llm");
    expect(routeFor("오늘 날씨", true, true)).toBe("rules");
  });
});
