import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { venueAccess, venueAccessComplete, venueAccessIsStub } from "@/lib/data/venueAccess";
import { lineLabel, STATION_NAMES, stationName, stationNameFull } from "@/lib/map/stationNames";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";

const VENUES = ["kspodome", "arena", "olympichall", "muselive", "woori", "lawn88", "waterstage"];
const STATIONS = ["올림픽공원", "몽촌토성", "한성백제", "둔촌오륜", "방이"];

describe("역 이름 4개 언어 표(F-11) — 서울시 역명 다국어 표기 기준", () => {
  it("5개 역 모두 4개 언어 이름이 있고, ko 가 아닌 이름에 한글이 없다", () => {
    for (const st of STATIONS) {
      for (const lang of ["ko", "en", "ja", "zh"] as const) expect(STATION_NAMES[st][lang].length).toBeGreaterThan(2);
      for (const lang of ["en", "ja", "zh"] as const) expect(stationNameFull(st, lang)).not.toMatch(/[가-힣]/);
    }
  });
  it("공식 표기: 영어·중국어는 그대로, 일본어는 한자 이름 + 안내판 가타카나", () => {
    expect(stationName("올림픽공원", "en")).toBe("Olympic Park Stn");
    expect(stationName("둔촌오륜", "en")).toBe("Dunchon Oryun Stn");
    expect(stationName("올림픽공원", "zh")).toBe("奥林匹克公园站");
    expect(stationName("몽촌토성", "zh")).toBe("梦村土城站");
    expect(stationName("올림픽공원", "ja")).toBe("オリンピック公園駅");
    expect(stationNameFull("올림픽공원", "ja")).toBe("オリンピック公園駅(オリンピックゴンウォン)");
    expect(stationNameFull("한성백제", "ja")).toBe("漢城百済駅(ハンソンベクチェ)");
    expect(stationNameFull("올림픽공원", "ko")).toBe("올림픽공원역");
    expect(lineLabel("5·9", "ja")).toBe("5·9号線");
    expect(lineLabel("8", "en")).toBe("Line 8");
  });
});

// 공연장마다 5개 역이 든 저장본(2026-12-01 판)이 있을 때만. 공개 대체 파일이나 예전 판이면 건너뛴다
if (!venueAccessComplete) console.log(`TMAP 저장본 ${venueAccessIsStub ? "없음(비공개)" : "예전 판(새 역 없음)"} → 5개 역 테스트 건너뜀`);
describe.skipIf(!venueAccessComplete)("공연장마다 공원 둘레 5개 역(F-14)", () => {
  it("모든 공연장에 몽촌토성역·한성백제역을 포함한 5개 역의 일반·계단 없는 길이 있고, 걷는 시간 순이다", () => {
    for (const id of VENUES) {
      const a = venueAccess(id)!;
      expect(a.routes.map((r) => r.station).sort()).toEqual([...STATIONS].sort());
      for (const r of a.routes) {
        expect(r.distanceM).toBeGreaterThan(100);
        expect(r.distanceM).toBeLessThan(3000);
        expect(r.stepFree?.distanceM).toBeGreaterThan(100);
        expect(["elevator", "lift"]).toContain(r.stepFree?.via);
      }
      const t = a.routes.map((r) => r.timeMin);
      expect(t).toEqual([...t].sort((x, y) => x - y));
    }
    expect(venueAccess("kspodome")!.routes.find((r) => r.station === "몽촌토성")!.lines).toBe("8");
    expect(venueAccess("kspodome")!.routes.find((r) => r.station === "한성백제")!.lines).toBe("9");
  });

  it("get_station_access: 4개 언어 요약에 5개 역이 그 언어 이름으로 나온다", async () => {
    const { getStationAccess } = await import("@/lib/tools/access");
    for (const lang of ["ko", "en", "ja", "zh"] as const) {
      const r = await getStationAccess.run({ venue: "olympichall", lang } as never);
      for (const st of STATIONS) expect(r.summary).toContain(stationNameFull(st, lang));
      if (lang !== "ko") expect(r.summary.replace(/올림픽홀|KSPO DOME\(체조경기장\)/g, "")).not.toMatch(/[가-힣]/);
      const routes = (r.data as { routes: { station: string; stationName: string; lineName: string }[] }).routes;
      expect(routes).toHaveLength(5);
      expect(routes[0].stationName).toBe(stationNameFull(routes[0].station, lang));
      expect(r.sources[0].mode).toBe("file");
    }
  });

  it("plan_trip_home: 가장 가까운 역으로 비교하고 다른 역(몽촌토성·한성백제 포함)까지 걷는 시간을 덧붙인다", async () => {
    const { planTripHome } = await import("@/lib/tools/exit");
    const r = await planTripHome.run({ venue: "kspodome", event_date: "2026-11-29", lang: "ja" } as never);
    expect(r.summary).toContain("夢村土城駅(モンチョントソン)(8号線)");
    expect(r.summary).toContain("漢城百済駅(ハンソンベクチェ)(9号線)");
    expect(r.summary).not.toMatch(/Olympic Park Stn|[가-힣]/);
    const others = (r.data as { plan: { subway: { station: string; otherStations?: { station: string }[] } } }).plan.subway;
    expect(others.station).toBe("올림픽공원역");
    expect(others.otherStations?.map((o) => o.station).sort()).toEqual(["둔촌오륜역", "몽촌토성역", "방이역", "한성백제역"]);
  });

  it("OSM 대체 경로 파일에 35개 조합의 일반·계단 없는 길이 있고 ODbL 표기가 있다", () => {
    const g = JSON.parse(readFileSync("data/processed/venue-routes.geojson", "utf8")) as { attribution: string; features: { properties: { venue: string; station: string; kind: string } }[] };
    expect(g.attribution).toMatch(/OpenStreetMap contributors \(ODbL/);
    for (const v of VENUES) for (const st of STATIONS) for (const kind of ["normal", "stepFree"]) expect(g.features.some((f) => f.properties.venue === v && f.properties.station === st && f.properties.kind === kind), `${v} ${st} ${kind}`).toBe(true);
  });
});

describe("새 역 데이터가 없는 저장본(예전 환경 변수)에서도 깨지지 않는다", () => {
  it("공개 대체 파일: 역 좌표·엘리베이터·리프트는 5개 역 모두 있고, 경로가 없으면 그 공연장은 '경로 정보 없음'으로 답한다", () => {
    const pub = JSON.parse(readFileSync("data/processed/venueAccess.public.json", "utf8")) as { stub: boolean; stations: { name: string }[]; access: { station: string; elevators: unknown[]; lifts: unknown[] }[] | Record<string, { station: string; elevators: unknown[]; lifts: unknown[] }> };
    expect(pub.stub).toBe(true);
    expect(pub.stations.map((s) => s.name).sort()).toEqual([...STATIONS].sort());
    const acc = Object.values(pub.access);
    for (const st of STATIONS) {
      const a = acc.find((x) => x.station === st)!;
      expect(a.elevators.length + a.lifts.length, st).toBeGreaterThan(0);
    }
  });
  it("화면·도구는 저장본에 있는 역만 순서대로 쓴다(없는 역을 가정하지 않는다)", () => {
    // RoutePanel·StationRoutes·get_station_access 는 venueAccess(id).routes 를 그대로 돈다 — 3개만 있으면 3개만 나온다
    const src = readFileSync("components/map/RoutePanel.tsx", "utf8");
    expect(src).toMatch(/acc\.routes\.map\(\(r\) => r\.station\)/);
    expect(src).not.toMatch(/routes\.map\(\(r\) => r\.station\)\.slice\(0, 2\)/);
    expect(readFileSync("components/myshow/StationRoutes.tsx", "utf8")).toMatch(/a\.routes\.length > 2/);
  });
});
