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
    // 모델 확률은 응답에 없다(평균을 못 이김) — 기준 비율만
    expect("probability" in (d.fullProb ?? {})).toBe(false);
    expect(r.summary).not.toMatch(/모델 확률|참고용/);
    // 권고 규칙은 운영자 설정값(기본값 예시)임을 밝힌다
    expect(d.overlap!.rule).toEqual({ overflowLeadMin: 120, extraStaffPerVenue: 2, custom: false });
    expect(r.summary).toMatch(/기본값 예시/);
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

describe("겹침 권고 규칙(운영자 설정)", () => {
  it("운영자가 정한 값으로 개방 시각·인력이 바뀐다", async () => {
    const { getOpsForecast } = await import("@/lib/tools/ops");
    const r = await getOpsForecast.run({ date: "2026-11-29", lang: "ko", overflow_lead_min: 90, extra_staff_per_venue: 3 } as never);
    const d = r.data as import("@/lib/tools/ops").OpsForecast;
    expect(d.overlap!.overflowOpenAt).toBe("15:30");
    expect(d.overlap!.extraStaff).toBe(3);
    expect(d.overlap!.rule.custom).toBe(true);
    expect(r.summary).toMatch(/운영자 설정값/);
  });
});

describe("get_ops_forecast 응답 정리", () => {
  it("모델 판단과 운영자 겹침 규칙의 출처를 나누고, 영어 응답의 한글 제목에 (Korean title)을 붙인다", async () => {
    const { getOpsForecast } = await import("@/lib/tools/ops");
    const r = await getOpsForecast.run({ date: "2026-11-29", lang: "en" } as never);
    expect(r.summary).toMatch(/\[Occupancy model\][^[]*overflow lot: (not needed|needed from)/);
    expect(r.summary).toMatch(/\[Operator overlap rule\] Open the overflow lot at 15:00/);
    expect(r.summary).not.toMatch(/overflow lot: no\b/);
    const d = r.data as import("@/lib/tools/ops").OpsForecast;
    for (const s of d.overlap!.shows) if (/[가-힣]/.test(s.title)) expect(s.title).toMatch(/\(Korean title\)$/);
    expect(r.summary).toMatch(/\(Korean title\)/);
    const ko = await getOpsForecast.run({ date: "2026-11-29", lang: "ko" } as never);
    expect(ko.summary).toMatch(/\[점유 모델 기준\]/);
    expect(ko.summary).toMatch(/\[운영자 겹침 규칙\] 임시주차장 15:00 개방 권고/);
    expect(ko.summary).not.toMatch(/Korean title/);
  });
  it("입출차 데이터 표기는 README 와 같다(수집 원본 2,411,225건 / 학습 2,259,594건)", async () => {
    const { DATASET_MAP } = await import("@/lib/data/registry");
    // F-13: 이름은 포털 등록 제목 그대로, 건수는 출처 줄 뒤에 붙는 detail 로 옮겼다
    expect(DATASET_MAP.inout2025.nameKo).toBe("올림픽공원 입출차정보(전체구역)");
    expect(DATASET_MAP.inout2025.detail?.ko).toContain("수집 원본 2,411,225건 / 학습 2,259,594건");
    const { sourceLine } = await import("@/lib/data/sourceLabel");
    expect(sourceLine([{ key: "inout2025", provider: "한국체육산업개발(주)", dataset: DATASET_MAP.inout2025.nameKo, mode: "file" }], "ko")).toBe("출처: 한국체육산업개발(주), 올림픽공원 입출차정보(전체구역), 2025, 수집 원본 2,411,225건 / 학습 2,259,594건 [file]");
  });
});
