import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const LANGS = ["ko", "en", "ja", "zh"] as const;
const msgs = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(readFileSync(`messages/${l}.json`, "utf8"))]));
const get = (o: unknown, path: string) => path.split(".").reduce<unknown>((a, k) => (a && typeof a === "object" ? (a as Record<string, unknown>)[k] : undefined), o);

describe("내 공연 여정·주차 위치 저장(D-2~D-4)", () => {
  it("여정·주차·행동 문구가 4개 언어에 모두 있고 자리표시자가 같다", () => {
    const keys = ["journey.cta.title", "journey.cta.pick", "journey.stepFree.label", "journey.steps.arrive", "journey.steps.arriveWhen", "journey.steps.gate", "journey.steps.seat", "journey.steps.after", "journey.steps.afterWhen", "journey.steps.zoneNote", "journey.parking.save", "journey.parking.note", "journey.parking.zones.east2", "journey.estimateNote"];
    for (const k of keys) {
      const ko = get(msgs.ko, k) as string;
      expect(typeof ko, k).toBe("string");
      const vars = (ko.match(/\{\w+\}/g) ?? []).sort();
      for (const l of LANGS) {
        const v = get(msgs[l], k);
        expect(typeof v, `${l} ${k}`).toBe("string");
        expect(((v as string).match(/\{\w+\}/g) ?? []).sort(), `${l} ${k}`).toEqual(vars);
      }
    }
  });
  it("주차 위치 저장은 서버로 보내지 않는다(네트워크 호출 코드 없음, localStorage 만)", () => {
    const src = readFileSync("components/myshow/ParkingSpot.tsx", "utf8") + readFileSync("lib/myshow.ts", "utf8");
    expect(src).not.toMatch(/fetch\(|XMLHttpRequest|navigator\.sendBeacon|axios/);
    expect(readFileSync("lib/myshow.ts", "utf8")).toMatch(/localStorage\.setItem\(PARKING_KEY/);
  });
  it("불확실성·출처 표시 문구가 화면 문구에서 사라지지 않았다", () => {
    const ko = JSON.stringify(msgs.ko);
    for (const w of ["예상", "가정", "구역별 예측 없음", "저장본", "예시"]) expect(ko, w).toContain(w);
    const map = readFileSync("lib/map/stationNames.ts", "utf8");
    expect(map).toContain("OSM 기준 경로");
    expect(map).toContain("OSM-based route");
  });
  it("여정 타임라인은 순서 목록(ol)로 마크업하고 주 행동(꽉 찬 초록)은 하나다", () => {
    const src = readFileSync("components/myshow/MyShowCard.tsx", "utf8");
    expect(src).toMatch(/<ol[^>]*aria-label=\{j\("timeline"\)\}/);
    // 주 행동(꽉 찬 초록 btn-primary)은 카드 전체에 하나 — 공연 후 단계의 출차 예보. 좌석 시야는 회색 면 버튼(2026-12-01 정돈)
    expect((src.match(/className=\{primary\}/g) ?? []).length).toBe(1);
    expect(src).toMatch(/<Link href=\{exitHref\} className=\{primary\}>/);
    expect(src).toMatch(/<Link href=\{`\/seats\?venue=\$\{seat\}`\} className=\{grey\}>/);
  });
});
