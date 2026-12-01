import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { judgeParking, liveComparable, liveLevel, liveLongTermEst, type ParkingBaseline } from "@/lib/data/parkingBaseline";
import { withOccupancy } from "@/lib/data/adapters/parkingLive";
import { judgementText, type ParkingData } from "@/lib/tools/parking";

/**
 * D-084: 실시간 대수를 2025 기록과 견줄 수 없는 시간대(심야·이른 아침, comparable=false)에는 혼잡·만차 단계를 내지 않고(판단 보류)
 * 공영주차장도 권하지 않는다. 대수는 그대로. 견줄 수 있는 시간대(낮)는 예전과 같다.
 * 실측 사례: 2026-12-01(화) 06:30, 1,551대 → 예전에는 50% '혼잡' + 공영주차장 3곳 권유.
 */
const base = JSON.parse(readFileSync("data/processed/parking-hour-baseline.json", "utf8")) as ParkingBaseline;
const cal = JSON.parse(readFileSync("data/processed/parking-calibration.json", "utf8")) as { capacityEst: number; thresholds: { busyPct: number; fullPct: number } };
const LANGS = ["ko", "en", "ja", "zh"] as const;
/** 바꾸기 전 단계 계산(withOccupancy·judgeParking 에 있던 식 그대로) */
const oldLevel = (n: number) => {
  const pct = Math.round((n / cal.capacityEst) * 100);
  return pct >= cal.thresholds.fullPct ? "full" : pct >= cal.thresholds.busyPct ? "busy" : "smooth";
};
/** D-085: 견줄 수 있는 시간대의 실시간 값은 장기 주차 추정분을 뺀 (대수 − 추정분)에 옛 식을 적용한 것과 같다 */
const est = liveLongTermEst(base)!;
const corrLevel = (n: number) => oldLevel(Math.max(0, n - est));

describe("비교 불가 시간대: 단계 없음(판단 보류)", () => {
  it("평일 6시 1,551대 → 단계 없음·held, 대수와 점유율 숫자는 그대로", () => {
    const j = judgeParking(1551, "weekday", 6, cal, base)!;
    expect(j.comparable).toBe(false);
    expect(j.basis).toBe("live");
    expect(j.held).toBe(true);
    expect(j.level).toBeNull();
    expect(j.vsUsual).toBeNull();
    expect(j.pctOfEventDayPeak).toBeNull();
    expect(j.occupancyPct).toBe(Math.round((1551 / cal.capacityEst) * 100));
  });

  it("withOccupancy 도 같은 시간대면 단계를 내지 않는다(받은 시각 KST 기준)", () => {
    const r = withOccupancy(1551, "2026-11-30T21:30:00.000Z", "ok"); // 2026-12-01(화) 06:30 KST
    expect(r.total).toBe(1551);
    expect(r.level).toBeUndefined();
    expect(r.held).toBe(true);
    expect(r.occupancyPct).toBe(Math.round((1551 / cal.capacityEst) * 100));
  });

  it("판단 문장(4개 언어): 단계 낱말·'판단:' 없이 보류와 제공 기관 설명을 말한다", () => {
    const j = judgeParking(1551, "weekday", 6, cal, base)!;
    const held = { ko: "판단 보류", en: "Verdict withheld", ja: "判断保留", zh: "暂不判断" };
    const provider = { ko: "제공 기관 설명에 따르면", en: "According to the provider's description", ja: "提供機関の説明によると", zh: "根据提供机构的说明" };
    const levelWords = { ko: /판단: |원활|만차에 가까움/, en: /Verdict: |\bbusy —|nearly full|plenty of space/, ja: /判断: |空きあり|ほぼ満車/, zh: /判断: |畅通|接近满车/ };
    for (const lang of LANGS) {
      const t = judgementText(j, lang);
      expect(t).toContain(held[lang]);
      expect(t).toContain(provider[lang]);
      expect(t).not.toMatch(levelWords[lang]);
      expect(t).not.toContain(`${j.occupancyPct}%`); // 점유율로 붐빔을 암시하지 않는다
      expect(t).toContain(j.usual.median.toLocaleString("en-US"));
      if (lang !== "ko") expect(t).not.toMatch(/[가-힣]/);
    }
  });

  it("비교 불가 시간대는 평일 21 ~ 8시, 주말·공휴일 22 ~ 9시(정의는 그대로: 평소 상위 10% < 실시간 심야 바닥값)", () => {
    const hours = (dt: "weekday" | "weekend") => [...Array(24).keys()].filter((h) => !liveComparable(dt, h, base));
    expect(hours("weekday")).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 21, 22, 23]);
    expect(hours("weekend")).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 22, 23]);
    for (const dt of ["weekday", "weekend"] as const)
      for (let h = 0; h < 24; h++) expect(liveComparable(dt, h, base)).toBe(base.hours[dt][h].p90 >= base.liveNightFloor!.median);
  });
});

describe("비교 가능 시간대: (대수 − 장기 주차 추정분)에 예전 식을 적용한다(D-085)", () => {
  it("liveLevel 은 견줄 수 있으면 (대수 − 추정분)에 예전 식을 적용한 단계를 낸다", () => {
    for (let n = 0; n <= 4000; n += 7) expect(liveLevel(n, cal, true, est).level).toBe(corrLevel(n));
  });

  it("평일 15시 1,551대 → 보정 대수로 단계·평소 대비·공연일 최대 대비를 낸다", () => {
    const j = judgeParking(1551, "weekday", 15, cal, base)!;
    expect(j.held).toBe(false);
    expect(j.level).toBe(corrLevel(1551));
    expect(j.vsUsual).not.toBeNull();
    expect(j.pctOfEventDayPeak).not.toBeNull();
    const r = withOccupancy(1551, "2026-12-01T06:00:00.000Z", "ok"); // 15:00 KST
    expect(r.level).toBe(corrLevel(1551));
    expect(r.held).toBeUndefined();
  });

  it("실시간 값이 없을 때(평소 중앙값 판단)는 심야에도 예전처럼 단계를 낸다", () => {
    const j = judgeParking(null, "weekday", 6, cal, base)!;
    expect(j.basis).toBe("usual");
    expect(j.held).toBe(false);
    expect(j.level).toBe(oldLevel(base.hours.weekday[6].median));
  });
});

describe("get_parking_status: 판단 보류면 공영주차장을 권하지 않는다", () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
    vi.unstubAllEnvs();
  });

  const run = async (now: string) => {
    vi.stubEnv("OLPARK_OFFLINE", "");
    vi.stubEnv("OLPARK_NOW", now);
    vi.stubEnv("KSPONCO_PARKING_API_KEY", "test-key-not-real");
    globalThis.fetch = (async (url: string) =>
      String(url).includes("parkingorsApi.do") ? new Response(`[{"parking_sum":1551}]`, { status: 200 }) : new Response("", { status: 500 })) as typeof fetch;
    const { getParkingStatus } = await import("@/lib/tools/parking");
    const rs = await Promise.all((["ko", "en", "ja", "zh"] as const).map((lang) => getParkingStatus.run({ lang })));
    return rs.map((r) => ({ data: r.data as ParkingData, summary: r.summary }));
  };

  it("06:30(화): 대수는 그대로, 단계 없음, parkBusy=false, 권유 문장 없음(4개 언어)", async () => {
    const rs = await run("2026-12-01T06:30:00+09:00");
    for (const r of rs) {
      expect(r.data.liveTotal).toBe(1551);
      expect(r.data.held).toBe(true);
      expect(r.data.level).toBeUndefined();
      expect(r.data.judgement?.level).toBeNull();
      expect(r.data.parkBusy).toBe(false);
      expect(r.summary).toMatch(/1,551/);
      expect(r.summary).not.toMatch(/공영주차장도 생각해|nearby public lots|公営駐車場もご検討|附近公营停车场/);
    }
  });

  it("15:00(화) 같은 대수: 보정 대수로 단계를 내고, 붐비면 공영주차장을 권한다(D-085)", async () => {
    const rs = await run("2026-12-01T15:00:00+09:00");
    for (const r of rs) {
      expect(r.data.held).toBeUndefined();
      expect(r.data.level).toBe(corrLevel(1551));
      expect(r.data.parkBusy).toBe(corrLevel(1551) !== "smooth" || (r.data.fullShareNow ?? 0) >= 0.3);
      if (r.data.parkBusy && r.data.publicLots?.length) expect(r.summary).toMatch(/공영주차장|public lots|公営駐車場|公营停车场/);
    }
  });
});
