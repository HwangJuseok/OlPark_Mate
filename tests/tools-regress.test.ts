import { afterAll, beforeAll, describe, expect, it } from "vitest";

// 2026-11-29 MCP 외부 호출로 찾은 버그 3개의 회귀 테스트(저장본만 사용, '지금' 고정)
beforeAll(() => {
  process.env.OLPARK_OFFLINE = "1";
  process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";
});
afterAll(() => {
  delete process.env.OLPARK_OFFLINE;
  delete process.env.OLPARK_NOW;
});

describe("get_events 요약", () => {
  it("Next 는 지금 이후 회차(과거 시작일이 아님), 오늘 공연이 공연장·시각과 함께 나온다", async () => {
    const { getEvents } = await import("@/lib/tools/events");
    const r = await getEvents.run({ date_from: "2026-11-29", date_to: "2026-11-29", lang: "en" } as never);
    expect(r.summary).not.toMatch(/Next: 2026-04-04/);
    expect(r.summary).toMatch(/Next: 2026-11-29 (15|17):00/);
    expect(r.summary).toMatch(/Today: .*KSPO DOME 17:00/);
    expect(r.summary).toMatch(/\(Korean title\)/);
  });
});

describe("predict_exit_wait 입력", () => {
  it("minutes_after_end=0 → '0분 vs 25분'을 비교하고, 추천은 두 값보다 손해가 아니다", async () => {
    const { predictExit } = await import("@/lib/tools/exit");
    const { pred } = await predictExit({ venue: "kspodome", event_date: "2026-11-29", minutes_after_end: 0, weather: "clear" });
    expect(pred.at.minute).toBe(0);
    expect(pred.later.minute).toBe(25);
    expect(pred.best.minute).toBeGreaterThanOrEqual(0);
    const cost = (x: { minute: number; p50: number }) => x.minute + x.p50;
    expect(cost(pred.best)).toBeLessThanOrEqual(cost(pred.at));
    expect(cost(pred.best)).toBeLessThanOrEqual(cost(pred.later));
  });
  it("대기는 출구 도착 기준: 0분에 나서면 10분(차까지 걷기 가정) 뒤 대기, 응답에 기준을 적는다", async () => {
    const { predictExit, predictExitWait, WALK_TO_CAR_MIN } = await import("@/lib/tools/exit");
    const { pred } = await predictExit({ venue: "kspodome", event_date: "2026-11-29", minutes_after_end: 0, weather: "clear" });
    expect(WALK_TO_CAR_MIN).toBe(10);
    expect(pred.at.arrive).toBe(10);
    expect(pred.later.arrive).toBe(35);
    expect(pred.basisNote).toBe("exit-arrival");
    // 종료 후 10분 칸의 대기(p50)와 같다
    expect(pred.at.p50).toBe(pred.waitP50[1]);
    const r = await predictExitWait.run({ venue: "kspodome", event_date: "2026-11-29", minutes_after_end: 0, weather: "clear", lang: "ko" } as never);
    expect(r.summary).toMatch(/출구 도착 시각 기준/);
    const en = await predictExitWait.run({ venue: "kspodome", event_date: "2026-11-29", minutes_after_end: 0, weather: "clear", lang: "en" } as never);
    expect(en.summary).toMatch(/arrival at the exit/);
  });
});
