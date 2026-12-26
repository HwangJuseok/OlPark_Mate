import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import { resolveCalendar } from "@/lib/calendarRange";

const today = "2026-12-27";

describe("캘린더 범위(앞뒤 12개월)", () => {
  it("주소에 값이 없거나 없는 달이면 이번 달", () => {
    for (const month of [undefined, "", "2026-13", "abc", ["2026-11", "2026-10"]])
      expect(resolveCalendar({ month }, today)?.month).toBe("2026-12");
  });
  it("12개월 끝은 열리고 그 너머로 가는 링크는 없다", () => {
    expect(resolveCalendar({ month: "2025-12" }, today)).toMatchObject({ prev: null, next: "2026-01" });
    expect(resolveCalendar({ month: "2027-12" }, today)).toMatchObject({ prev: "2027-11", next: null });
  });
  it("13개월부터는 없는 페이지", () => {
    for (const month of ["2025-11", "2028-01", "0001-01", "9999-12"])
      expect(resolveCalendar({ month }, today)).toBeNull();
  });
  it("표시 중인 달의 날짜만 받는다", () => {
    expect(resolveCalendar({ month: "2027-01", day: "2027-01-05" }, today)?.day).toBe("2027-01-05");
    expect(resolveCalendar({ month: "2027-01", day: "2027-02-05" }, today)?.day).toBeUndefined();
    expect(resolveCalendar({ day: "2099-01-01" }, today)?.day).toBeUndefined();
  });
});

describe("robots.txt", () => {
  const rules = [robots().rules].flat();
  it("모든 봇에 월·날짜가 붙은 캘린더 주소를 막고 기존 규칙은 유지", () => {
    expect(rules.find((r) => r.userAgent === "*")).toMatchObject({ allow: "/", disallow: ["/admin", "/api/", "/calendar?"] });
  });
  it("AI 수집 봇은 전체를 막고, 사용자 요청으로 오는 봇은 이름을 넣지 않는다", () => {
    const ai = rules.find((r) => r.disallow === "/");
    expect(ai?.userAgent).toContain("ClaudeBot");
    expect(rules.flatMap((r) => r.userAgent)).not.toContain("Claude-User");
  });
});
