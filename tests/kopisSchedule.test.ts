import { describe, expect, it } from "vitest";
import { parseSchedule, performsBetween, performsOn, startTimesOn } from "@/lib/model/kopisSchedule";

// 실제 KOPIS dtguidance 문구(2025~2026 올림픽공원 공연에서 가져옴)
const KIDS = "화요일 ~ 금요일(11:00,14:00), 토요일(11:00,14:00,16:30), 일요일(11:00,14:00), HOL(14:00,16:30)";
const CONCERT = "금요일(19:30), 토요일 ~ 일요일(15:00,19:30)";
const WEEKEND_ONLY = "토요일 ~ 일요일(15:00)"; // 백 번째 리뷰

describe("parseSchedule", () => {
  it("요일 범위·시각 목록·HOL 을 해석한다", () => {
    expect(parseSchedule(KIDS)).toEqual([
      { days: [2, 3, 4, 5], times: ["11:00", "14:00"] },
      { days: [6], times: ["11:00", "14:00", "16:30"] },
      { days: [0], times: ["11:00", "14:00"] },
      { days: "HOL", times: ["14:00", "16:30"] },
    ]);
  });
  it("토요일 ~ 일요일 처럼 주를 넘어가는 범위", () => {
    expect(parseSchedule(WEEKEND_ONLY)).toEqual([{ days: [6, 0], times: ["15:00"] }]);
  });
  it("해석할 수 없거나 비어 있으면 빈 목록", () => {
    expect(parseSchedule(undefined)).toEqual([]);
    expect(parseSchedule("공연 일정 추후 공지")).toEqual([]);
  });
});

describe("startTimesOn", () => {
  it("요일에 맞는 시작 시각", () => {
    expect(startTimesOn(CONCERT, "2025-11-07")).toEqual(["19:30"]); // 금
    expect(startTimesOn(CONCERT, "2025-11-09")).toEqual(["15:00", "19:30"]); // 일
    expect(startTimesOn(CONCERT, "2025-11-10")).toEqual([]); // 월
  });
  it("공휴일엔 HOL 규칙을 우선(2025-10-03 개천절, 금요일)", () => {
    expect(startTimesOn(KIDS, "2025-10-03")).toEqual(["14:00", "16:30"]);
  });
});

describe("performsOn / performsBetween", () => {
  it("휴연일은 공연 없음, 일정을 모르면 있다고 본다", () => {
    expect(performsOn(WEEKEND_ONLY, "2026-12-01")).toBe(false); // 화
    expect(performsOn(WEEKEND_ONLY, "2026-12-05")).toBe(true); // 토
    expect(performsOn(undefined, "2026-12-01")).toBe(true);
  });
  it("기간 중 하루라도 공연이 있으면 true", () => {
    expect(performsBetween(WEEKEND_ONLY, "2026-11-30", "2026-12-04")).toBe(false); // 월~금
    expect(performsBetween(WEEKEND_ONLY, "2026-11-30", "2026-12-05")).toBe(true);
  });
});

describe("내 공연(lib/myshow)", () => {
  it("휴연일을 뺀 관람 가능일, 그날 시작·종료, .ics", async () => {
    const { showDates, showTimes, icsFor } = await import("@/lib/myshow");
    // 2026-12-05 토, 12-06 일, 12-07 월
    const s = { startDate: "2026-12-04", endDate: "2026-12-07", schedule: "토요일(18:00), 일요일(15:00)" };
    expect(showDates(s, "2026-12-01")).toEqual(["2026-12-05", "2026-12-06"]);
    expect(showTimes({ schedule: s.schedule, runtimeMin: 120 }, "2026-12-05")).toMatchObject({ start: "18:00", end: "20:00", assumed: false });
    expect(showTimes({ schedule: s.schedule }, "2026-12-06")).toMatchObject({ start: "15:00", end: "17:30", assumed: true });
    const ics = icsFor({ id: "PF1", title: "테스트, 공연", ...s, date: "2026-12-05", venueName: "KSPO DOME" }, { url: "https://x", alarm: "a", note: "n" });
    expect(ics).toContain("DTSTART;TZID=Asia/Seoul:20261205T180000");
    expect(ics).toContain("DTEND;TZID=Asia/Seoul:20261205T203000");
    expect(ics).toContain("SUMMARY:테스트\\, 공연"); // .ics 규칙: 쉼표 앞에 역슬래시
    expect(ics).toContain("TRIGGER:-PT2H");
  });
});
