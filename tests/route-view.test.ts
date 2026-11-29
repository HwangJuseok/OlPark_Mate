import { afterEach, describe, expect, it, vi } from "vitest";
import { routeView, tmapStart, type OsmFeature, type SavedRoute } from "@/lib/map/routeView";
import { mw } from "@/lib/map/stationNames";

/** 지도 패널 경로 선택(D-075): TMAP 지연·실패·키 없음·상한 도달이어도 OSM 경로로 그리고, OSM 도 없는 역은 저장본 거리로 지도를 그린다 */
const osm: OsmFeature = { properties: { fromType: "exit", fromLabel: "3번 출구", distanceM: 676, timeMin: 8, via: ["양재대로"], best: true }, geometry: { coordinates: [[127.1307, 37.5162], [127.1290, 37.5175], [127.1274, 37.5192]] } };
const saved: SavedRoute = { distanceM: 1421, timeMin: 20, stepFree: { distanceM: 1500, timeMin: 21, via: "elevator", from: { lat: 37.5197, lon: 127.1378 } } };
const tmapOk = { source: "tmap" as const, distanceM: 712, timeMin: 9, geometry: [[127.1307, 37.5162], [127.1274, 37.5192]] as [number, number][], steps: ["양재대로를 따라 17m 이동"] };

describe("지도 패널 경로 선택(lib/map/routeView)", () => {
  it("TMAP 성공이면 TMAP 선·거리·'경로 © TMAP'", () => {
    const v = routeView(tmapOk, osm, saved, false);
    expect(v.source).toBe("tmap");
    expect(v.distanceM).toBe(712);
    expect(v.line.length).toBe(2);
    expect(mw("srcTmap", "ko")).toBe("경로 © TMAP");
    expect(mw("srcTmap", "en")).toBe("Route © TMAP");
  });
  it.each([
    ["키 없음", { source: "osm" as const, reason: "no-key" }],
    ["하루 상한", { source: "osm" as const, reason: "daily-cap" }],
    ["오류·지연(타임아웃)", { source: "osm" as const, reason: "error" }],
    ["응답 없음(fetch 실패)", null],
  ])("TMAP %s이면 OSM 경로를 그리고 출처를 OSM 으로 표시한다", (_n, t) => {
    const v = routeView(t, osm, saved, false);
    expect(v.source).toBe("osm");
    expect(v.line.length).toBe(3);
    expect(v.distanceM).toBe(676);
    expect(v.via).toEqual(["양재대로"]);
    expect(mw("srcOsm", "ko")).toBe("OSM 기준 경로");
  });
  it("OSM 경로가 없는 역(둔촌오륜역 → KSPO DOME)은 TMAP 실패 시 저장본 거리·시간으로 지도를 그린다(선 없음)", () => {
    const v = routeView({ source: "osm", reason: "error" }, null, saved, false);
    expect(v.source).toBe("saved");
    expect(v.line).toEqual([]);
    expect(v.distanceM).toBe(1421);
    const sf = routeView({ source: "osm", reason: "error" }, null, saved, true);
    expect(sf.distanceM).toBe(1500);
    expect(sf.fromType).toBe("elevator");
    for (const l of ["ko", "en", "ja", "zh"] as const) expect(mw("srcSaved", l).length).toBeGreaterThan(5);
  });
  it("OSM 경로가 없어도 TMAP 출발점을 역 좌표·엘리베이터에서 잡는다(예전엔 출발점이 없어 TMAP 을 부르지 않았다)", () => {
    const stPt = { lat: 37.519683, lon: 127.137989 };
    const access = { elevators: [{ lat: 37.5195, lon: 127.138 }], lifts: [] };
    expect(tmapStart(osm, false, stPt, access, saved)).toEqual({ lon: 127.1307, lat: 37.5162 });
    expect(tmapStart(null, false, stPt, access, saved)).toEqual(stPt);
    expect(tmapStart(null, true, stPt, access, saved)).toEqual(saved.stepFree!.from);
    expect(tmapStart(null, true, stPt, access, { distanceM: 1, timeMin: 1 })).toEqual(access.elevators[0]);
    expect(tmapStart(null, false, undefined, undefined)).toBeNull();
  });
});

describe("TMAP 서버 함수(app/api/route-map) — 모킹", () => {
  const realFetch = globalThis.fetch;
  const hang = (init?: RequestInit) =>
    new Promise<Response>((_, rej) => {
      const abort = () => rej(new DOMException("The operation was aborted.", "AbortError"));
      if (init?.signal?.aborted) abort();
      init?.signal?.addEventListener("abort", abort);
    });
  const body = JSON.stringify({ from: { lat: 37.5162, lon: 127.1307 }, to: { lat: 37.5192, lon: 127.1274 }, stepFree: false });
  const req = () => new Request("http://x/api/route-map", { method: "POST", body });
  afterEach(() => {
    globalThis.fetch = realFetch;
    vi.resetModules();
  });
  it("타임아웃은 화면 기본값과 별개로 최대 6초이고, 지연되면 OSM 대체를 알린다", async () => {
    process.env.TMAP_APP_KEY = "test-key";
    process.env.TMAP_TIMEOUT_MS = "200";
    globalThis.fetch = vi.fn((_u: string | URL | Request, init?: RequestInit) => hang(init)) as typeof fetch;
    const mod = await import("@/app/api/route-map/route");
    expect(mod.TMAP_TIMEOUT_MS).toBe(200);
    const t0 = Date.now();
    const r = await (await mod.POST(req())).json();
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(r).toEqual({ source: "osm", reason: "error" });
    delete process.env.TMAP_TIMEOUT_MS;
  });
  it("성공 응답은 선·거리·단계를 돌려주고, 하루 상한에 닿으면 TMAP 을 부르지 않는다", async () => {
    process.env.TMAP_APP_KEY = "test-key";
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ features: [{ geometry: { type: "Point", coordinates: [127.1307, 37.5162] }, properties: { totalDistance: 712, totalTime: 540, description: "출발" } }, { geometry: { type: "LineString", coordinates: [[127.1307, 37.5162], [127.1274, 37.5192]] }, properties: {} }] }), { status: 200 }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const mod = await import("@/app/api/route-map/route");
    const ok = await (await mod.POST(req())).json();
    expect(ok.source).toBe("tmap");
    expect(ok.distanceM).toBe(712);
    expect(ok.timeMin).toBe(9);
    expect(ok.geometry.length).toBe(2);
    expect(ok.steps).toEqual(["출발"]);
    mod.__setDailyCountForTest(mod.DAILY_CAP);
    const calls = fetchMock.mock.calls.length;
    const capped = await (await mod.POST(req())).json();
    expect(capped).toEqual({ source: "osm", reason: "daily-cap" });
    expect(fetchMock.mock.calls.length).toBe(calls);
  });
});
