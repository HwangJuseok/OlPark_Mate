import { describe, expect, it } from "vitest";
import { KEEP_DAYS, lostStatus, lostSummary } from "@/lib/data/lostStatus";

/** D-076 L1 — 보관 기간(공고 기준 6개월 = 183일) 판정과 머리글 요약 */
describe("유실물 보관 상태", () => {
  const now = Date.parse("2026-11-30T12:00:00+09:00");
  it("접수일이 183일 넘게 지났으면 만료, 주인과 연락됐으면 연락됨, 그 밖은 보관 중", () => {
    expect(KEEP_DAYS).toBe(183);
    expect(lostStatus({ date: "2026-11-01" }, now)).toBe("waiting");
    expect(lostStatus({ date: "2026-05-01" }, now)).toBe("expired");
    expect(lostStatus({ date: "2026-05-01", contacted: true }, now)).toBe("contacted");
  });
  it("요약: 전체 N건 중 보관 중 M건(만료·연락됨 제외)", () => {
    expect(lostSummary([{ date: "2026-11-01" }, { date: "2026-05-01" }, { date: "2026-11-20", contacted: true }], now)).toEqual({ total: 3, kept: 1 });
  });
});
