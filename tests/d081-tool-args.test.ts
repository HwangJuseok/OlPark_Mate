import { describe, expect, it } from "vitest";
import { isRealDate, isRealMonth } from "@/lib/tools/args";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-30T15:00:00+09:00";

/** 최종 점검 2-3: 도구 인자 검증 — 없는 날짜·월은 내부 예외나 엉뚱한 답이 아니라 검증 오류로, 모르는 공연장은 답 앞에 알림 */
describe("날짜·월 인자", () => {
  it("실제 달력에 있는 날짜만", () => {
    expect(isRealDate("2026-12-05")).toBe(true);
    expect(isRealDate("2028-02-29")).toBe(true); // 윤년
    for (const bad of ["2026-13-45", "2026-02-31", "2026-00-00", "2027-02-29", "어제", "2026-1-5", "20261205", ""]) expect(isRealDate(bad)).toBe(false);
    expect(isRealMonth("2026-12")).toBe(true);
    for (const bad of ["2026-13", "2026-00", "12월", "2026-1", ""]) expect(isRealMonth(bad)).toBe(false);
  });
  it("도구: 없는 날짜·월은 zod 검증 오류(전에는 'Invalid time value' 예외 / '2026-13-01(65)' 같은 답)", async () => {
    const { callTool } = await import("@/lib/tools");
    const cases: [string, Record<string, unknown>][] = [
      ["get_events", { date_from: "2026-13-45", lang: "ko" }],
      ["get_crowd_calendar", { month: "2026-13", lang: "ko" }],
      ["get_crowd_calendar", { month: "12월", lang: "en" }],
      ["get_ops_forecast", { date: "2026-00-00", lang: "ko" }],
      ["get_weather", { date: "2026-02-31", lang: "ja" }],
      ["predict_exit_wait", { venue: "kspodome", event_date: "어제", lang: "ko" }],
      ["search_lost_items", { query: "지갑", date_from: "2026-99-99", lang: "zh" }],
    ];
    for (const [name, args] of cases) await expect(callTool(name, args), `${name} ${JSON.stringify(args)}`).rejects.toMatchObject({ name: "ZodError" });
  });
  it("있는 날짜·먼 미래·과거는 그대로 답한다", async () => {
    const { callTool } = await import("@/lib/tools");
    expect((await callTool("get_events", { date_from: "2099-01-01", date_to: "2099-01-31", lang: "ko" })).summary).toContain("공연이 없어요");
    expect((await callTool("get_crowd_calendar", { month: "2026-12", lang: "ko" })).summary).toContain("2026-12");
  });
});

describe("모르는 공연장", () => {
  it("답 앞에 KSPO DOME 기준이라고 알린다(4개 언어), 아는 공연장·빈 값은 그대로", async () => {
    const { venueFallbackNote } = await import("@/lib/tools/exit");
    expect(venueFallbackNote("nowhere", "ko")).toContain("찾지 못해 KSPO DOME 기준");
    expect(venueFallbackNote("nowhere", "en")).toContain("so this is for KSPO DOME");
    expect(venueFallbackNote("nowhere", "ja")).toContain("KSPO DOME 基準");
    expect(venueFallbackNote("nowhere", "zh")).toContain("按 KSPO DOME");
    for (const ok of ["kspodome", "올림픽홀", "Olympic Hall", "arena", undefined, ""]) expect(venueFallbackNote(ok, "ko")).toBe("");
    const { callTool } = await import("@/lib/tools");
    const r = await callTool("predict_exit_wait", { venue: "nowhere", event_date: "2026-11-30", lang: "ko" });
    expect(r.summary.startsWith("'nowhere' 공연장을 찾지 못해")).toBe(true);
    const ok = await callTool("predict_exit_wait", { venue: "kspodome", event_date: "2026-11-30", lang: "ko" });
    expect(ok.summary.startsWith("KSPO DOME")).toBe(true);
  });
});
