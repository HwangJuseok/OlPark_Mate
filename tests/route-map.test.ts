import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const R = 6371000;
const dist = (a: [number, number], b: [number, number]) => {
  const dLat = ((b[1] - a[1]) * Math.PI) / 180, dLon = ((b[0] - a[0]) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a[1] * Math.PI) / 180) * Math.cos((b[1] * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};

describe("지도용 OSM 경로 파일(data/processed/venue-routes.geojson)", () => {
  const g = JSON.parse(readFileSync("data/processed/venue-routes.geojson", "utf8"));
  const fs = g.features as { properties: Record<string, unknown> & { kind: string; via: string[]; distanceM: number; timeMin: number; best: boolean; venue: string; station: string }; geometry: { type: string; coordinates: [number, number][] } }[];
  it("형식: FeatureCollection, ODbL 출처, LineString, 필수 속성", () => {
    expect(g.type).toBe("FeatureCollection");
    expect(g.attribution).toMatch(/OpenStreetMap contributors/);
    expect(g.source.osmDataAsOf).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(fs.length).toBeGreaterThan(20);
    for (const f of fs) {
      expect(f.geometry.type).toBe("LineString");
      expect(f.geometry.coordinates.length).toBeGreaterThan(2);
      for (const k of ["venue", "station", "lines", "kind", "fromType", "fromLabel", "distanceM", "timeMin", "via", "best"]) expect(f.properties, k).toHaveProperty(k);
    }
  });
  it("계단 없는 길에는 계단 구간이 없고, 엘리베이터·리프트에서 출발한다", () => {
    const sf = fs.filter((f) => f.properties.kind === "stepFree");
    expect(sf.length).toBeGreaterThan(10);
    for (const f of sf) {
      expect(f.properties.via).not.toContain("계단");
      expect(["elevator", "lift"]).toContain(f.properties.fromType);
    }
  });
  it("단계 안내의 거리·시간이 그린 선의 길이와 같다(1 m 이내), 공연장·역 쌍마다 best 가 하나", () => {
    for (const f of fs) {
      const len = f.geometry.coordinates.slice(1).reduce((s, c, i) => s + dist(f.geometry.coordinates[i], c), 0);
      expect(Math.abs(len - f.properties.distanceM), `${f.properties.venue} ${f.properties.station} ${f.properties.kind}`).toBeLessThanOrEqual(1);
      expect(f.properties.timeMin).toBe(Math.max(1, Math.round(f.properties.distanceM / 80)));
    }
    const pairs = new Set(fs.map((f) => `${f.properties.venue}|${f.properties.station}|${f.properties.kind}`));
    for (const p of pairs) expect(fs.filter((f) => `${f.properties.venue}|${f.properties.station}|${f.properties.kind}` === p && f.properties.best).length, p).toBe(1);
  });
});

describe("TMAP 실시간 경로 서버 함수(app/api/route-map)", () => {
  it("응답을 디스크에 쓰지 않는다(파일 시스템 모듈을 쓰지 않음), 캐시 시간과 하루 상한이 코드에 있다", () => {
    const src = readFileSync("app/api/route-map/route.ts", "utf8");
    expect(src).not.toMatch(/from "node:fs|from "fs"|writeFile|appendFile/);
    expect(src).toMatch(/CACHE_TTL_MS = /);
    expect(src).toMatch(/DAILY_CAP = /);
  });
  it("키가 없으면 OSM 폴백을 알리고, 공원 밖 좌표는 거절한다", async () => {
    const saved = process.env.TMAP_APP_KEY;
    delete process.env.TMAP_APP_KEY;
    try {
      const { POST } = await import("@/app/api/route-map/route");
      const ok = await POST(new Request("http://x/api/route-map", { method: "POST", body: JSON.stringify({ from: { lat: 37.5162, lon: 127.1307 }, to: { lat: 37.5192, lon: 127.1274 }, stepFree: true }) }));
      expect(await ok.json()).toEqual({ source: "osm", reason: "no-key" });
      const bad = await POST(new Request("http://x/api/route-map", { method: "POST", body: JSON.stringify({ from: { lat: 35.1, lon: 129.0 }, to: { lat: 37.5192, lon: 127.1274 } }) }));
      expect(bad.status).toBe(400);
    } finally {
      if (saved !== undefined) process.env.TMAP_APP_KEY = saved;
    }
  });
});
