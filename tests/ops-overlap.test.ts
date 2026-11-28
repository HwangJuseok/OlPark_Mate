import { describe, expect, it } from "vitest";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";

describe("get_ops_forecast 공연 겹침 경고", () => {
  it("2026-11-29: KSPO DOME + 올림픽홀 17:00 겹침, 좌석 합 17,452, 만차 확률과 근거를 준다", async () => {
    const { getOpsForecast } = await import("@/lib/tools/ops");
    const r = await getOpsForecast.run({ date: "2026-11-29", lang: "ko" } as never);
    const d = r.data as import("@/lib/tools/ops").OpsForecast;
    expect(d.overlap).not.toBeNull();
    const venues = d.overlap!.shows.map((s) => s.venue).sort();
    expect(venues).toEqual(expect.arrayContaining(["kspodome", "olympichall"]));
    expect(venues).toEqual(["kspodome", "olympichall"]);
    expect(d.overlap!.seatsSum).toBe(17452);
    expect(d.overlap!.extraStaff).toBe(2);
    expect(d.overlap!.overflowOpenAt).toBe("15:00");
    expect(d.fullProb?.probability).toBeGreaterThan(0);
    expect(d.fullProb?.basis.significant).toBe(false);
    expect(r.summary).toMatch(/공연 겹침/);
    expect(r.summary).toMatch(/고점유일/);
    expect(d.fullProb?.threshold).toBe(1766);
    expect(d.fullProb?.baseRate).toBeGreaterThan(0);
    // 시작 +30분 전(15:00)이라 나우캐스트는 없다 → 사전 모델
    expect(d.nowcast).toBeNull();
  });
});

describe("나우캐스트(앱 적용)", () => {
  it("시작 +30분 이후에만 내고, 고정 모델 M2 와 같은 값을 낸다", async () => {
    const { nowcast } = await import("@/lib/model/opsModels");
    const base = { date: "2026-11-29", start: "17:00", runtimeMin: 130, seats: 17452, parkingSum: 1850 };
    expect(await nowcast({ ...base, nowMin: 17 * 60 + 20 })).toBeNull();
    const n = await nowcast({ ...base, nowMin: 17 * 60 + 30 });
    expect(n?.input.typical).toBe(1093);
    expect(n?.total3h).toBe(1097);
    expect(n!.pi80[0]).toBeLessThan(n!.total3h);
    expect(n!.pi80[1]).toBeGreaterThan(n!.total3h);
    expect(await nowcast({ ...base, nowMin: 19 * 60 + 10 })).toBeNull();
  });
});
