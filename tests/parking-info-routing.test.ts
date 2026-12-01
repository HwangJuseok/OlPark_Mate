import { describe, expect, it } from "vitest";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";

/**
 * 주차 요금·수용 대수 질문(2026-12-01) — holdout-3 에서 찾은 결함: 규칙 경로가 '주차' 낱말만 보고 실시간 현황(get_parking_status)을 답했다.
 * 고친 뒤: 배포 라우팅은 LLM 으로 보내고(질문 언어로 옮겨 말함), 규칙 경로는 공식 FAQ(요금 19019 · 주차시설 19018)로 답한다.
 * 문항은 holdout-3 과 겹치지 않게 새로 썼다.
 */
const FEE: [string, "ko" | "en" | "ja" | "zh"][] = [
  ["올림픽공원에 차 세우면 주차비 얼마 나와?", "ko"],
  ["What is the parking fee at Olympic Park?", "en"],
  ["オリンピック公園の駐車場代はいくらかかりますか？", "ja"],
  ["在奥林匹克公园停车一小时要多少钱？", "zh"],
];
const CAP: [string, "ko" | "en" | "ja" | "zh"][] = [
  ["올림픽공원 주차장은 차를 몇 대 수용해?", "ko"],
  ["How many cars can the Olympic Park parking lots hold?", "en"],
  ["公園の駐車場は全部で何台まで停められますか？", "ja"],
  ["公园的停车场容量有多大？", "zh"],
];

describe("주차 요금·수용 대수 → 공식 FAQ", () => {
  it("요금 질문(4개 언어): 규칙 경로가 실시간 현황이 아니라 FAQ 요금(10분당 600원)으로 답한다", async () => {
    const { ruleBasedReply, parkingInfoQuery } = await import("@/lib/chat/fallback");
    for (const [q, lang] of FEE) {
      expect(parkingInfoQuery(q), q).not.toBeNull();
      const r = await ruleBasedReply(q, lang);
      expect(r.tools, q).toEqual(["search_faq"]);
      expect(r.text, q).toMatch(/600원/);
      expect(r.text, q).not.toMatch(/주차 중이에요|cars are parked now|台 駐車中|当前停有/);
    }
  });

  it("수용 대수 질문(4개 언어): FAQ 주차시설(2800여대)로 답한다", async () => {
    const { ruleBasedReply, parkingInfoQuery } = await import("@/lib/chat/fallback");
    for (const [q, lang] of CAP) {
      expect(parkingInfoQuery(q), q).not.toBeNull();
      const r = await ruleBasedReply(q, lang);
      expect(r.tools, q).toEqual(["search_faq"]);
      expect(r.text, q).toMatch(/2800여대/);
    }
  });

  it("배포 라우팅: 요금·수용 대수 질문은 규칙으로 먼저 답하지 않고 LLM 으로(질문 언어로 옮겨 말하도록)", async () => {
    const { routeFor } = await import("@/lib/chat/routing");
    for (const [q] of [...FEE, ...CAP]) expect(routeFor(q, true, true), q).toBe("llm");
  });

  it("지금 혼잡 여부를 묻는 주차 질문은 예전처럼 주차 현황으로 답한다", async () => {
    const { ruleBasedReply, parkingInfoQuery } = await import("@/lib/chat/fallback");
    for (const [q, lang] of [["주차장 지금 붐벼?", "ko"], ["Is the parking busy now?", "en"]] as const) {
      expect(parkingInfoQuery(q), q).toBeNull();
      expect((await ruleBasedReply(q, lang)).tools, q).toContain("get_parking_status");
    }
  });
});
