import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("실시간 주차 점유율: 분자·분모 같은 범위(세 구역)", () => {
  it("보정값이 세 구역 범위이고, 예전 공원 전체 값은 previous 로만 남는다", () => {
    const cal = JSON.parse(readFileSync("data/processed/parking-calibration.json", "utf8"));
    expect(cal.scope).toBe("3zone");
    expect(cal.previous.capacityEst).toBe(3279);
    expect(cal.thresholds.busyPct).toBeLessThan(cal.thresholds.fullPct);
  });
  it("withOccupancy 가 세 구역 분모로 점유율을 낸다(사전 예측 중앙값 2,019대 — 원시 66%, D-085 부터 단계는 장기 주차 추정분을 뺀 대수로)", async () => {
    const { withOccupancy } = await import("@/lib/data/adapters/parkingLive");
    const { liveLongTermEst } = await import("@/lib/data/parkingBaseline");
    const cal = JSON.parse(readFileSync("data/processed/parking-calibration.json", "utf8"));
    const r = withOccupancy(2019, "2026-11-29T17:00:00+09:00", "ok");
    const est = liveLongTermEst()!;
    expect(r.capacityEst).toBe(cal.capacityEst);
    expect(r.rawOccupancyPct).toBe(Math.round((2019 / cal.capacityEst) * 100));
    expect(r.occupancyPct).toBe(Math.round(((2019 - est) / cal.capacityEst) * 100));
    const p = r.occupancyPct!;
    expect(r.level).toBe(p >= cal.thresholds.fullPct ? "full" : p >= cal.thresholds.busyPct ? "busy" : "smooth");
    expect(r.scope).toBe("동2·남2·북2 주차구역");
  });
});
