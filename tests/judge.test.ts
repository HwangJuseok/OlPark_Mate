import { describe, expect, it } from "vitest";
import { normalizeForJudge } from "../scripts/_judge";

describe("holdout-2 판정기 정규화", () => {
  it("12시간제·한/일/중 시각을 24시간제로 덧붙인다", () => {
    expect(normalizeForJudge("starts at 5:00 PM")).toMatch(/17:00/);
    expect(normalizeForJudge("starts at 6 pm")).toMatch(/18:00/);
    expect(normalizeForJudge("오후 5시에 시작")).toMatch(/17:00/);
    expect(normalizeForJudge("午後5時開演")).toMatch(/17:00/);
    expect(normalizeForJudge("下午5点开始")).toMatch(/17:00/);
    expect(normalizeForJudge("17時開演")).toMatch(/17:00/);
    expect(normalizeForJudge("17：00")).toMatch(/17:00/);
  });
  it("천 단위 구분과 날짜 표기", () => {
    expect(normalizeForJudge("95,000원")).toMatch(/95000/);
    expect(normalizeForJudge("12月5日")).toMatch(/12-05/);
    expect(normalizeForJudge("12월 5일")).toMatch(/12-05/);
    expect(normalizeForJudge("on Dec 5")).toMatch(/12-05/);
  });
});
