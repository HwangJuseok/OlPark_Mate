import { describe, expect, it } from "vitest";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";

describe("챗봇 기능 결함 수정(holdout-1 결과를 본 뒤, 일반 규칙)", () => {
  it("강좌 검색: 검색어를 낱말로 나누고 요일을 맞춘다", async () => {
    const { searchCourses } = await import("@/lib/tools/local");
    const cs = [
      { id: "1", center: "c", sport: "아쿠아로빅", name: "아쿠아-10시(토)", days: "토", time: "10:00~10:50", fee: 35000, ongoing: true },
      { id: "2", center: "c", sport: "아쿠아로빅", name: "아쿠아-19시", days: "월수금", time: "19:00~19:50", fee: 52000, ongoing: true },
      { id: "3", center: "c", sport: "요가", name: "요가 A", days: "화목", time: "09:00", ongoing: true },
    ];
    expect(searchCourses(cs, "아쿠아로빅 토요일 반").map((c) => c.id)).toEqual(["1"]);
    expect(searchCourses(cs, "aqua Saturday").length).toBeGreaterThan(0); // 모두 맞는 게 없으면 하나라도 맞는 것
    expect(searchCourses(cs, "요가").map((c) => c.id)).toEqual(["3"]);
  });
  it("편의시설 요약에 상세 위치(게이트 등)가 들어간다", async () => {
    const { findFacilities } = await import("@/lib/tools/facilities");
    const r = await findFacilities.run({ type: "흡연구역", near: "KSPO DOME", lang: "en" } as never);
    expect(r.summary).toMatch(/\(.*게이트.*\)/);
  });
  it("규칙으로 먼저 답하는 건 자체로 답이 끝나는 의도만, 여러 의도가 섞이면 LLM", async () => {
    const { isSimpleQuestion } = await import("@/lib/chat/fallback");
    expect(isSimpleQuestion("오늘 날씨 어때?")).toBe(true);
    expect(isSimpleQuestion("화장실 어디예요?")).toBe(true);
    expect(isSimpleQuestion("이번 주 공연 뭐 있어?")).toBe(false); // 공연은 조건이 다양 → LLM
    expect(isSimpleQuestion("콘서트 끝날 때 몇 도야? 우산 필요해?")).toBe(false); // 날씨+공연 → LLM
    expect(isSimpleQuestion("演唱会散场的时候几度？")).toBe(false);
  });
});
