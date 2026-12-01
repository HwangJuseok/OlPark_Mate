import { describe, expect, it } from "vitest";
import { venueAccess } from "@/lib/data/venueAccess";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";

/**
 * AI 도우미 맥락(2026-12-01): ① 사용자가 허락한 현재 위치 ② 저장한 '내 공연' ③ 없으면 예전처럼.
 * 시설 질문은 기준점에서 가까운 순 3곳을 OSM 보행로 거리·도보 시간(분속 80 m)과 함께, 공원 밖(1 km 넘게)이면 위치를 쓰지 않고 그 사실을 알린다.
 * 행동 버튼은 도구 결과의 실제 좌표·번호로만, 다음 질문 칩은 미리 정한 표에서만.
 */
const IN_PARK = { lat: 37.5187798, lon: 127.1234518 }; // 88마당(편의시설 데이터의 실제 좌표)
const OUTSIDE = { lat: 37.4979, lon: 127.0276 }; // 강남역 부근 — 공원에서 9 km 넘게
const LANGS = ["ko", "en", "ja", "zh"] as const;
const TOILET_Q = { ko: "화장실 어디", en: "where is the toilet", ja: "トイレどこ", zh: "厕所在哪" };
const hasVenues = !!venueAccess("kspodome");
const SHOW = { title: "[서울] 2026 이승철 40주년 콘서트", venue: "olympichall", venueName: "올림픽홀", date: "2026-12-05", start: "18:00" };

describe("맥락 검증", () => {
  it("범위 밖 좌표·형식이 틀린 값은 버리고, 맥락이 있으면 응답 캐시를 쓰지 않는다", async () => {
    const { sanitizeContext, hasContext } = await import("@/lib/chat/context");
    expect(sanitizeContext({ loc: { lat: 91, lon: 0 } })).toEqual({});
    expect(sanitizeContext({ loc: { lat: "37.5", lon: 127 } })).toEqual({});
    expect(sanitizeContext({ myShow: { title: "x", date: "12/5" } })).toEqual({});
    const c = sanitizeContext({ loc: IN_PARK, stepFree: true, myShow: { ...SHOW, venue: "olympic hall<script>" } });
    expect(c.loc?.lat).toBeCloseTo(IN_PARK.lat, 6);
    expect(c.loc?.lon).toBeCloseTo(IN_PARK.lon, 6);
    expect(c.myShow?.venue).toBeUndefined();
    expect(hasContext(c)).toBe(true);
    expect(hasContext({})).toBe(false);
    const route = (await import("node:fs")).readFileSync("app/api/chat/route.ts", "utf8");
    expect(route).toMatch(/firstTurn && !hasContext\(ctx\) \? cacheKey/);
  });
});

describe("시설 질문: 기준점에서 가까운 순(4개 언어)", () => {
  it("위치 있음: 가까운 3곳, 거리 오름차순, 도보 시간 = 거리 ÷ 80(반올림, 최소 1분)", async () => {
    const { ruleBasedReply } = await import("@/lib/chat/fallback");
    for (const lang of LANGS) {
      const r = await ruleBasedReply(TOILET_Q[lang], lang, { loc: IN_PARK });
      expect(r.tools).toEqual(["find_facilities"]);
      const d = r.cards[0].data as { basis: string; nearest: { walk: { meters: number; minutes: number } }[] };
      expect(d.basis).toBe("location");
      expect(d.nearest.length).toBe(3);
      for (let i = 1; i < 3; i++) expect(d.nearest[i].walk.meters).toBeGreaterThanOrEqual(d.nearest[i - 1].walk.meters);
      for (const n of d.nearest) expect(n.walk.minutes).toBe(Math.max(1, Math.round(n.walk.meters / 80)));
      expect(r.text).toMatch(/①/);
      if (lang !== "ko") expect(r.text).not.toMatch(/지금 위치에서/);
      expect(r.actions?.filter((a) => a.kind === "map").length).toBe(3);
      expect(r.actions?.every((a) => a.href.startsWith("https://www.openstreetmap.org/?mlat="))).toBe(true);
    }
  });

  it("계단 없는 길: 같은 기준점에서 계단 없는 보행망 거리(같거나 더 길다)", async () => {
    const { walkFrom } = await import("@/lib/map/walkGraph");
    const targets = [{ lat: 37.5179041, lon: 127.1169116 }, { lat: 37.5140784, lon: 127.1276414 }];
    const a = walkFrom(IN_PARK, targets, false), b = walkFrom(IN_PARK, targets, true);
    for (let i = 0; i < targets.length; i++) if (a[i] && b[i]) expect(b[i]!.meters).toBeGreaterThanOrEqual(a[i]!.meters);
    const { ruleBasedReply } = await import("@/lib/chat/fallback");
    const r = await ruleBasedReply("화장실 어디", "ko", { loc: IN_PARK, stepFree: true });
    expect(r.text).toMatch(/계단 없는 길 기준/);
  });

  it("위치 없음: 예전처럼 목록(가까운 순 계산 없음)", async () => {
    const { ruleBasedReply } = await import("@/lib/chat/fallback");
    const r = await ruleBasedReply("화장실 어디", "ko", {});
    const d = r.cards[0].data as { basis: unknown; nearest?: unknown[] };
    expect(d.basis).toBeUndefined();
    expect(r.text).toMatch(/화장실 \d+곳이 있어요/);
  });

  it("공원 밖 위치: 위치를 쓰지 않고 한 줄로 알린다(4개 언어)", async () => {
    const { ruleBasedReply } = await import("@/lib/chat/fallback");
    const note = { ko: /1 km 넘게 떨어져/, en: /more than 1 km from the park/, ja: /1 km以上離れて/, zh: /超过1公里/ };
    for (const lang of LANGS) {
      const r = await ruleBasedReply(TOILET_Q[lang], lang, { loc: OUTSIDE });
      expect(r.text).toMatch(note[lang]);
      expect((r.cards[0].data as { outside: boolean }).outside).toBe(true);
    }
  });

  it.skipIf(!hasVenues)("공원 밖 위치 + 내 공연: 공연장 기준으로 가까운 순", async () => {
    const { ruleBasedReply } = await import("@/lib/chat/fallback");
    const r = await ruleBasedReply("화장실 어디", "ko", { loc: OUTSIDE, myShow: SHOW });
    const d = r.cards[0].data as { basis: string; outside: boolean; nearest: unknown[] };
    expect(d.outside).toBe(true);
    expect(d.basis).toBe("venue");
    expect(d.nearest.length).toBe(3);
    expect(r.text).toMatch(/올림픽홀 기준/);
    expect(r.text).toMatch(/대신 올림픽홀 기준/);
  });
});

describe("내 공연: 출차·귀가 질문에 공연장·날짜를 다시 묻지 않는다", () => {
  it("내 공연 있음 → 그 공연장·날짜로 도구를 부른다 / 없음 → 예전 기본값", async () => {
    const { withContext } = await import("@/lib/chat/context");
    expect(withContext("predict_exit_wait", { venue: "kspodome", lang: "ko" }, { myShow: SHOW })).toMatchObject({ venue: "olympichall", event_date: "2026-12-05" });
    expect(withContext("plan_trip_home", { lang: "en" }, { myShow: SHOW })).toMatchObject({ venue: "olympichall", event_date: "2026-12-05" });
    // 사용자가 다른 공연장·날짜를 말하면 그대로
    expect(withContext("predict_exit_wait", { venue: "arena", event_date: "2026-12-25", lang: "ko" }, { myShow: SHOW })).toMatchObject({ venue: "arena", event_date: "2026-12-25" });
    expect(withContext("predict_exit_wait", { venue: "kspodome", lang: "ko" }, {})).toEqual({ venue: "kspodome", lang: "ko" });
    const { contextNote } = await import("@/lib/chat/context");
    expect(contextNote({ myShow: SHOW })).toMatch(/venue id olympichall\) on 2026-12-05, starts 18:00/);
    expect(contextNote({ loc: IN_PARK })).not.toMatch(/37\.5|127\.1/);
    expect(contextNote({})).toBe("");
  });

  it("규칙 경로: '공연 끝나고 언제 나가?'가 내 공연의 공연장·날짜로 답한다", async () => {
    const { ruleBasedReply } = await import("@/lib/chat/fallback");
    const withShow = await ruleBasedReply("공연 끝나고 언제 나가?", "ko", { myShow: SHOW });
    expect(withShow.tools).toContain("predict_exit_wait");
    expect(withShow.text).toMatch(/올림픽홀/);
    const without = await ruleBasedReply("공연 끝나고 언제 나가?", "ko", {});
    expect(without.text).toMatch(/KSPO DOME/);
  });
});

describe("다음 질문 칩·구어체", () => {
  it("의도별 표에서 2개씩, 4개 언어, 방금 물은 질문은 뺀다", async () => {
    const { followUps } = await import("@/lib/chat/followups");
    for (const lang of LANGS) {
      for (const tools of [["find_facilities"], ["get_parking_status"], ["predict_exit_wait"], ["get_events"], [], ["unknown_tool"]]) {
        const f = followUps(tools, lang);
        expect(f.length).toBe(2);
        if (lang !== "ko") expect(f.join(" ")).not.toMatch(/[가-힣]/);
      }
    }
    expect(followUps(["get_parking_status"], "ko", "주차 요금은 얼마야?")).not.toContain("주차 요금은 얼마야?");
  });

  it("'주차 몇시에 빼야됨'(차를 빼다)은 출차 질문으로 본다(구어체 점검에서 찾음)", async () => {
    const { ruleBasedReply } = await import("@/lib/chat/fallback");
    const r = await ruleBasedReply("주차 몇시에 빼야됨", "ko", {});
    expect(r.tools).toContain("predict_exit_wait");
    expect(r.tools).not.toContain("get_parking_status");
  });
});
