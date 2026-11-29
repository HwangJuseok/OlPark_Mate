/**
 * 지도 패널의 경로 선택(순수 함수, D-075). 화면(RoutePanel)과 테스트가 같이 쓴다.
 *  우선순위: TMAP 실시간(성공) → OSM 사전 계산 경로 → 저장본 거리·시간(경로 선 없음) → 없음.
 *  "지도를 불러오지 못했어요"는 지도 라이브러리·타일이 실패할 때만 쓴다(여기서 정하지 않는다).
 */
export type Pt = { lat: number; lon: number };
export type OsmFeature = {
  properties: { fromType: "exit" | "elevator" | "lift"; fromLabel: string; distanceM: number; timeMin: number; via: string[]; best: boolean };
  geometry: { coordinates: [number, number][] };
};
export type TmapResult =
  | { source: "tmap"; distanceM: number; timeMin: number; geometry: [number, number][]; steps: string[] }
  | { source: "osm"; reason: string };
export type SavedRoute = { distanceM: number; timeMin: number; stepFree?: { distanceM: number; timeMin: number; via: "elevator" | "lift"; from: Pt } };
export type StationAccess = { elevators: Pt[]; lifts: Pt[] } | undefined;

/**
 * TMAP 요청의 출발점. OSM 경로가 있으면 그 첫 점(출구·엘리베이터), 없으면 계단 없는 길은 역 엘리베이터·리프트, 일반 길은 역 대표 좌표.
 * (예전에는 OSM 경로가 없는 역 — 둔촌오륜역 → KSPO DOME 등 — 에서 출발점이 없어 TMAP 을 아예 부르지 않았다)
 */
export function tmapStart(osm: OsmFeature | null, stepFree: boolean, stationPt: Pt | undefined, access: StationAccess, saved?: SavedRoute): Pt | null {
  if (osm) return { lon: osm.geometry.coordinates[0][0], lat: osm.geometry.coordinates[0][1] };
  if (stepFree) return saved?.stepFree?.from ?? access?.elevators[0] ?? access?.lifts[0] ?? stationPt ?? null;
  return stationPt ?? null;
}

export type RouteView = {
  source: "tmap" | "osm" | "saved" | "none";
  line: [number, number][]; // [lon, lat]
  distanceM?: number;
  timeMin?: number;
  via: string[];
  steps: string[];
  fromType: "exit" | "elevator" | "lift";
};

export function routeView(tmap: TmapResult | null, osm: OsmFeature | null, saved: SavedRoute | undefined, stepFree: boolean): RouteView {
  const fromType: RouteView["fromType"] = osm?.properties.fromType ?? (stepFree ? (saved?.stepFree?.via ?? "elevator") : "exit");
  if (tmap?.source === "tmap") return { source: "tmap", line: tmap.geometry, distanceM: tmap.distanceM, timeMin: tmap.timeMin, via: [], steps: tmap.steps, fromType };
  if (osm) return { source: "osm", line: osm.geometry.coordinates, distanceM: osm.properties.distanceM, timeMin: osm.properties.timeMin, via: osm.properties.via, steps: [], fromType };
  const s = stepFree ? saved?.stepFree : saved;
  if (s) return { source: "saved", line: [], distanceM: s.distanceM, timeMin: s.timeMin, via: [], steps: [], fromType };
  return { source: "none", line: [], via: [], steps: [], fromType };
}
