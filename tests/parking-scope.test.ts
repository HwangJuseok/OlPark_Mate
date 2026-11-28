import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("실시간 주차 점유율: 분자·분모 같은 범위(세 구역)", () => {
  it("보정값이 세 구역 범위이고, 예전 공원 전체 값은 previous 로만 남는다", () => {
    const cal = JSON.parse(readFileSync("data/processed/parking-calibration.json", "utf8"));
    expect(cal.scope).toBe("3zone");
    expect(cal.previous.capacityEst).toBe(3279);
    expect(cal.thresholds.busyPct).toBeLessThan(cal.thresholds.fullPct);
  });
  it("withOccupancy 가 세 구역 분모로 단계를 정한다(사전 예측 중앙값 2,019대 → 만차)", async () => {
    const { withOccupancy } = await import("@/lib/data/adapters/parkingLive");
    const cal = JSON.parse(readFileSync("data/processed/parking-calibration.json", "utf8"));
    const r = withOccupancy(2019, "2026-11-29T17:00:00+09:00", "ok");
    expect(r.capacityEst).toBe(cal.capacityEst);
    expect(r.occupancyPct).toBe(Math.round((2019 / cal.capacityEst) * 100));
    expect(r.level).toBe("full");
    expect(r.scope).toBe("동2·남2·북2 주차구역");
  });
});
