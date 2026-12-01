import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { judgeParking, liveComparable, liveLevel, liveLongTermEst, type ParkingBaseline } from "@/lib/data/parkingBaseline";
import { withOccupancy } from "@/lib/data/adapters/parkingLive";
import { judgementText, type ParkingData } from "@/lib/tools/parking";

/**
 * D-085: 낮(견줄 수 있는 시간대) 실시간 대수에서 장기 주차 추정분을 빼고 단계·점유율·평소 대비·공연일 최대 대비를 매긴다.
 * 추정분 = 실시간 심야 바닥값 중앙값(2026-11-30 01시대) − 그날 요일 유형·시간대의 2025 재차 중앙값(파일 값에서 계산).
 * 실측 사례: 2026-12-01(화) 09:05 2,103대 · 09:10 2,107대(공연 없는 평일) → 예전에는 68~69% '만차에 가까움' + 공영주차장 권유.
 */
const base = JSON.parse(readFileSync("data/processed/parking-hour-baseline.json", "utf8")) as ParkingBaseline;
const cal = JSON.parse(readFileSync("data/processed/parking-calibration.json", "utf8")) as { capacityEst: number; thresholds: { busyPct: number; fullPct: number } };
const LANGS = ["ko", "en", "ja", "zh"] as const;
const est = liveLongTermEst(base)!;
const pct = (n: number) => Math.round((n / cal.capacityEst) * 100);
const r10 = (n: number) => (Math.round(n / 10) * 10).toLocaleString("en-US");

describe("장기 주차 추정분", () => {
  it("파일 값에서 계산한다: 심야 바닥값 중앙값 − 그날(2026-11-30 월, 평일) 01시 2025 중앙값", () => {
    const f = base.liveNightFloor!;
    expect(f.date).toBe("2026-11-30");
    expect(est).toBe(f.median - base.hours.weekday[Number(f.window.slice(0, 2))].median);
    expect(est).toBeGreaterThan(0);
  });

  it("바닥값이 없으면 보정하지 않는다(null)", () => {
    expect(liveLongTermEst({ ...base, liveNightFloor: undefined })).toBeNull();
    expect(liveLongTermEst(null)).toBeNull();
  });
});

describe("견줄 수 있는 시간대: 보정 대수로 매긴다", () => {
  it("평범한 평일 10시는 만차가 아니다(오늘 아침 실측 2,107대, 2025 평소 중앙값·상위 10% 수준)", () => {
    const u = base.hours.weekday[10];
    for (const n of [2107, u.median + est, u.p90 + est]) {
      const j = judgeParking(n, "weekday", 10, cal, base)!;
      expect(j.comparable).toBe(true);
      expect(j.level).not.toBe("full");
      expect(j.correctedTotal).toBe(n - est);
      expect(j.occupancyPct).toBe(pct(n - est));
    }
    expect(judgeParking(u.median + est, "weekday", 10, cal, base)!.vsUsual).toBe("similar");
  });

  it("공연일 3,167대는 보정해도 만차다", () => {
    for (const [dt, h] of [["weekend", 18], ["weekday", 19], ["weekend", 15]] as const) {
      const j = judgeParking(3167, dt, h, cal, base)!;
      expect(j.comparable).toBe(true);
      expect(j.level).toBe("full");
      expect(j.correctedTotal).toBe(3167 - est);
      expect(["higher", "muchHigher"]).toContain(j.vsUsual);
    }
  });

  it("판정 필드: 보정 대수·추정분·원시 기준 점유율을 더하고, 공연일 최대 대비도 보정 대수로 낸다", () => {
    const j = judgeParking(2107, "weekday", 9, cal, base)!;
    expect(j.correctedTotal).toBe(2107 - est);
    expect(j.longTermEst).toBe(est);
    expect(j.rawOccupancyPct).toBe(pct(2107));
    expect(j.pctOfEventDayPeak).toBe(Math.round(((2107 - est) / base.eventDayPeak.median) * 100));
  });

  it("withOccupancy 와 judgeParking 은 같은 단계·점유율을 낸다(같은 함수 liveLevel)", () => {
    for (let n = 0; n <= 4000; n += 13) {
      const j = judgeParking(n, "weekday", 14, cal, base)!;
      const r = withOccupancy(n, "2026-12-01T05:00:00.000Z", "ok"); // 14:00 KST(화)
      expect(r.level).toBe(j.level);
      expect(r.occupancyPct).toBe(j.occupancyPct);
      expect(r.correctedTotal).toBe(j.correctedTotal);
      expect(r.total).toBe(n); // 원시 대수는 그대로
      expect(liveLevel(n, cal, true, est).level).toBe(j.level);
    }
  });

  it("실시간 값이 없을 때(평소 중앙값 판단)는 추정분을 빼지 않는다", () => {
    const j = judgeParking(null, "weekday", 10, cal, base)!;
    expect(j.correctedTotal).toBeUndefined();
    expect(j.occupancyPct).toBe(pct(base.hours.weekday[10].median));
  });
});

describe("보류 시간대는 D-084 와 똑같다", () => {
  const D084_KEYS = ["level", "held", "basis", "occupancyPct", "capacityEst", "thresholds", "vsUsual", "comparable", "liveFloor", "usual", "eventDayPeak", "pctOfEventDayPeak"].sort();
  it("모든 보류 시간대·대수에서 단계 없음, 원시 점유율, 보정 필드 없음", () => {
    for (const dt of ["weekday", "weekend"] as const)
      for (let h = 0; h < 24; h++) {
        if (liveComparable(dt, h, base)) continue;
        for (const n of [0, 1090, 1551, 2107, 3167]) {
          const j = judgeParking(n, dt, h, cal, base)!;
          expect(Object.keys(j).sort()).toEqual(D084_KEYS);
          expect(j.held).toBe(true);
          expect(j.level).toBeNull();
          expect(j.vsUsual).toBeNull();
          expect(j.pctOfEventDayPeak).toBeNull();
          expect(j.occupancyPct).toBe(pct(n));
          expect(liveLevel(n, cal, false, est)).toEqual({ occupancyPct: pct(n), level: null });
        }
      }
    const r = withOccupancy(1551, "2026-11-30T21:30:00.000Z", "ok"); // 06:30 KST
    expect(r.held).toBe(true);
    expect(r.level).toBeUndefined();
    expect(r.correctedTotal).toBeUndefined();
    expect(r.occupancyPct).toBe(pct(1551));
  });

  it("보류 문장(4개 언어)에는 보정 문구가 없다", () => {
    const j = judgeParking(1551, "weekday", 6, cal, base)!;
    for (const lang of LANGS) expect(judgementText(j, lang)).not.toMatch(/장기 주차 추정 약|long-term parked cars leaves|長期駐車の推定 約|减去长期停放车辆/);
  });
});

describe("get_parking_status: 원시값과 보정값을 함께 말한다(4개 언어)", () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
    vi.unstubAllEnvs();
  });

  it("평일 10:00 2,107대: 요약에 원시 2,107과 보정 약 값·추정분·실측 날짜가 모두 있고 만차가 아니다", async () => {
    vi.stubEnv("OLPARK_OFFLINE", "");
    vi.stubEnv("OLPARK_NOW", "2026-12-01T10:00:00+09:00");
    vi.stubEnv("KSPONCO_PARKING_API_KEY", "test-key-not-real");
    globalThis.fetch = (async (url: string) =>
      String(url).includes("parkingorsApi.do") ? new Response(`[{"parking_sum":2107}]`, { status: 200 }) : new Response("", { status: 500 })) as typeof fetch;
    const { getParkingStatus } = await import("@/lib/tools/parking");
    for (const lang of LANGS) {
      const r = await getParkingStatus.run({ lang });
      const d = r.data as ParkingData;
      expect(d.liveTotal).toBe(2107);
      expect(d.level).not.toBe("full");
      expect(d.judgement?.correctedTotal).toBe(2107 - est);
      expect(r.summary).toContain("2,107");
      expect(r.summary).toContain(r10(2107 - est));
      expect(r.summary).toContain(r10(est));
      expect(r.summary).toContain("2026-11-30");
      expect(r.summary).toContain(`${pct(2107 - est)}%`);
      if (lang !== "ko") expect(r.summary).not.toMatch(/[가-힣]/);
    }
  });
});
