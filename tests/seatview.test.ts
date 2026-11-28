import { describe, expect, it } from "vitest";
import { EYE_ABOVE_CHAIR, VENUES, VENUE_IDS, classOf, hiddenSeats, nearestSeat, rawSeats, seatIndex, seatView, venueSeats } from "@/lib/seatview";

describe("좌석 생성", () => {
  it.each(VENUE_IDS)("%s: 좌석이 있고 키가 겹치지 않는다", (id) => {
    const seats = venueSeats(id);
    expect(seats.length).toBeGreaterThan(500);
    expect(new Set(seats.map((s) => s.key)).size).toBe(seats.length);
  });
  it.each(VENUE_IDS)("%s: 열마다 번호가 1부터 빈틈없이 매겨진다(의자 없는 자리를 뺀 뒤 다시 번호)", (id) => {
    const rows = new Map<string, number[]>();
    for (const s of venueSeats(id)) (rows.get(`${s.tier}-${s.section}-${s.row}`) ?? rows.set(`${s.tier}-${s.section}-${s.row}`, []).get(`${s.tier}-${s.section}-${s.row}`)!).push(s.num);
    for (const nums of rows.values()) expect([...nums].sort((a, b) => a - b)).toEqual(nums.map((_, i) => i + 1));
  });
  it("측정 높이를 쓰면 의자 없는 자리를 빼므로 원래 배치보다 적거나 같다", () => {
    for (const id of VENUE_IDS) expect(venueSeats(id).length).toBeLessThanOrEqual(rawSeats(id).length);
  });
  it("좌석 찾기 색인: 층마다 구역이 있다", () => {
    const idx = seatIndex(venueSeats("kspodome"));
    expect(Object.keys(idx).sort()).toEqual(["floor", "t2", "t3"]);
    expect(idx.floor!.sections).toEqual(["A", "B", "C"]);
  });
  it("눈높이 상수", () => expect(EYE_ABOVE_CHAIR).toBeCloseTo(0.55));
});

describe("시야 계산", () => {
  const v = VENUES.kspodome;
  const seats = venueSeats("kspodome");
  it("등급 경계", () => {
    expect(classOf(85)).toBe("good");
    expect(classOf(84)).toBe("slight");
    expect(classOf(60)).toBe("slight");
    expect(classOf(59)).toBe("much");
    expect(classOf(34)).toBe("poor");
  });
  it("앞줄(1열)은 앞사람에게 가리지 않는다", () => {
    const first = seats.find((s) => s.tier === "t2" && s.row === 1)!;
    expect(seatView(v, first, "end", "sit").front).toBe(0);
  });
  it("2층 정면 대표 자리는 잘 보이고, 무대 바로 옆 자리는 감점된다", () => {
    const front = seats[nearestSeat(seats, v.reps.find((r) => r.id === "t2Front")!.near)];
    expect(seatView(v, front, "end", "sit").cls).toBe("good");
    const sideMost = seats.filter((s) => s.tier === "t2").reduce((a, b) => (seatView(v, b, "end", "sit").sideDeg > seatView(v, a, "end", "sit").sideDeg ? b : a));
    const r = seatView(v, sideMost, "end", "sit");
    expect(r.sideDeg).toBeGreaterThan(100);
    expect(r.side).toBe(true);
    expect(r.pct).toBeLessThan(60);
  });
  it("일어서면 눈이 0.3m 올라가 무대까지 거리가 바뀐다", () => {
    const s = seats[nearestSeat(seats, v.reps[1].near)];
    const sit = seatView(v, s, "end", "sit");
    const stand = seatView(v, s, "end", "stand");
    expect(stand.downDeg).toBeGreaterThanOrEqual(sit.downDeg);
  });
  it("돌출무대 길에 걸리는 좌석은 플로어 좌석만", () => {
    const hid = hiddenSeats(v, seats, "thrust");
    expect(hid.size).toBeGreaterThan(0);
    for (const i of hid) expect(seats[i].flat).toBe(true);
    expect(hiddenSeats(v, seats, "end").size).toBe(0);
  });
});
