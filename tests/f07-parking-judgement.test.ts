import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { judgeParking, liveLongTermEst, type ParkingBaseline } from "@/lib/data/parkingBaseline";
import { judgementText } from "@/lib/tools/parking";

/** F-07: 혼잡도 기록이 없는 시간대·실시간 값을 못 받을 때도 주차 혼잡 판단을 내린다 */
const base = JSON.parse(readFileSync("data/processed/parking-hour-baseline.json", "utf8")) as ParkingBaseline;
const cal = JSON.parse(readFileSync("data/processed/parking-calibration.json", "utf8")) as { capacityEst: number; thresholds: { busyPct: number; fullPct: number } };
const LANGS = ["ko", "en", "ja", "zh"] as const;
/** D-085: 낮 시간대 실시간 값은 장기 주차 추정분을 뺀 뒤 매긴다 — 아래 기대값은 보정 대수 기준으로 원시 대수에 추정분을 더해 넣는다 */
const est = liveLongTermEst(base)!;

describe("주차 기준선 파일", () => {
  it("요일 유형마다 24시간이 있고 분위수가 순서대로다", () => {
    for (const dt of ["weekday", "weekend"] as const) {
      expect(base.hours[dt]).toHaveLength(24);
      for (const h of base.hours[dt]) {
        expect(h.n).toBeGreaterThan(50);
        expect(h.p25).toBeLessThanOrEqual(h.median);
        expect(h.median).toBeLessThanOrEqual(h.p75);
        expect(h.p75).toBeLessThanOrEqual(h.p90);
      }
    }
    expect(base.days.weekday + base.days.weekend).toBe(base.days.complete);
    expect(base.eventDayPeak.median).toBeLessThanOrEqual(base.eventDayPeak.max);
  });
});

describe("judgeParking", () => {
  it("실시간 값이 있으면 보정값(추정 수용량·혼잡·만차 기준)으로 등급을 매긴다", () => {
    const at = (n: number) => judgeParking(n + est, "weekend", 15, cal, base)!; // n = 보정 대수
    const busyAt = Math.ceil((cal.thresholds.busyPct / 100) * cal.capacityEst) + 5;
    const fullAt = Math.ceil((cal.thresholds.fullPct / 100) * cal.capacityEst) + 5;
    expect(at(300).level).toBe("smooth");
    expect(at(busyAt).level).toBe("busy");
    expect(at(fullAt).level).toBe("full");
    expect(at(300).basis).toBe("live");
  });

  it("낮 시간대는 평소(같은 요일 유형·시간대)와 견주고 공연일 하루 최대 대비 비율을 준다", () => {
    const u = base.hours.weekend[15];
    // 원시 대수 = 보정 대수 + 추정분(D-085)
    expect(judgeParking(u.p25 - 1 + est, "weekend", 15, cal, base)!.vsUsual).toBe("lower");
    expect(judgeParking(u.median + est, "weekend", 15, cal, base)!.vsUsual).toBe("similar");
    expect(judgeParking(u.p75 + 1 + est, "weekend", 15, cal, base)!.vsUsual).toBe("higher");
    expect(judgeParking(u.p90 + 1 + est, "weekend", 15, cal, base)!.vsUsual).toBe("muchHigher");
    const j = judgeParking(u.median + est, "weekend", 15, cal, base)!;
    expect(j.comparable).toBe(true);
    expect(j.pctOfEventDayPeak).toBe(Math.round((u.median / base.eventDayPeak.median) * 100));
  });

  it("실시간 값을 못 받아도 판단을 내린다(평소 중앙값 기준)", () => {
    const j = judgeParking(null, "weekday", 10, cal, base)!;
    expect(j.basis).toBe("usual");
    expect(j.vsUsual).toBeNull();
    expect(["smooth", "busy", "full"]).toContain(j.level);
    expect(j.occupancyPct).toBe(Math.round((base.hours.weekday[10].median / cal.capacityEst) * 100));
  });

  it("심야에는 실시간 집계와 입출차 기록의 집계 기준이 달라 평소와 견주지 않는다", () => {
    const j = judgeParking(1070, "weekday", 1, cal, base)!;
    expect(j.comparable).toBe(false);
    expect(j.vsUsual).toBeNull();
    expect(j.pctOfEventDayPeak).toBeNull();
    expect(j.level).toBeNull(); // D-084: 견줄 수 없는 시간대의 실시간 값은 단계를 내지 않는다(판단 보류) — 전에는 "smooth"
    expect(j.held).toBe(true);
  });

  it("기준선이나 보정값이 없으면 판단을 지어내지 않는다", () => {
    expect(judgeParking(1000, "weekday", 10, null, base)).toBeNull();
    expect(judgeParking(1000, "weekday", 10, cal, null)).toBeNull();
  });
});

describe("판단 문장(4개 언어)", () => {
  it("'판단 불가'로 끝나지 않고, 4개 언어가 같은 숫자를 쓴다", () => {
    for (const [total, dt, hour] of [[1500, "weekday", 14], [null, "weekend", 16], [1070, "weekday", 1]] as const) {
      const j = judgeParking(total, dt, hour, cal, base)!;
      for (const lang of LANGS) {
        const t = judgementText(j, lang);
        expect(t.length).toBeGreaterThan(40);
        if (!j.held) expect(t).toContain(`${j.occupancyPct}%`); // 판단 보류 문장은 점유율로 붐빔을 암시하지 않는다(D-084)
        expect(t).toContain(j.usual.median.toLocaleString("en-US"));
        expect(t).not.toMatch(/판단 불가|기록이 없어|cannot (be )?(judge|determine)/);
      }
    }
  });

  it("원인을 추측하는 말(밤샘 주차 등)을 넣지 않는다 — 장기 주차는 제공 기관 설명으로만 말한다(D-084)", () => {
    const j = judgeParking(1070, "weekday", 1, cal, base)!;
    for (const lang of LANGS) expect(judgementText(j, lang)).not.toMatch(/밤샘|overnight|泊まり|過夜|过夜/);
    // 공공데이터포털 15168686 상세: "장기 주차인경우에는 종료일이 표기가 되어 있지 않아 실제 주차대수정보가 정확하지 않을수 있습니다"
    expect(judgementText(j, "ko")).toContain("제공 기관 설명에 따르면 장기 주차는 종료일이 표기되지 않아");
  });

  it("ko 가 아닌 언어의 문장에 한글이 섞이지 않는다", () => {
    for (const total of [1500, null]) {
      const j = judgeParking(total, "weekday", 14, cal, base)!;
      for (const lang of ["en", "ja", "zh"] as const) expect(judgementText(j, lang)).not.toMatch(/[가-힣]/);
    }
  });
});
