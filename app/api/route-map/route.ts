import { NextResponse } from "next/server";

/**
 * 지도 패널용 도보 경로 — TMAP 보행자 경로 API 를 서버에서만 호출한다(C-1).
 *  - 응답(좌표 포함)은 파일·DB·git 어디에도 쓰지 않는다. 같은 요청의 짧은 메모리 캐시만 둔다(CACHE_TTL_MS).
 *  - 인스턴스마다 하루 호출 상한(DAILY_CAP). 키 없음·상한 초과·오류·시간 초과면 { source: "osm" } 를 돌려주고,
 *    화면이 data/processed/venue-routes.geojson 의 OSM 계산 경로를 "OSM 기준 경로"로 보여 준다.
 *  - 무료 한도(SK open API, 2026-11 확인): 보행자 경로 1,000회/일. 화면 1회 열람 = 일반·계단 없는 길 최대 2회.
 *  - 챗봇·MCP 도구는 이 경로를 쓰지 않는다.
 */
export const CACHE_TTL_MS = 10 * 60 * 1000;
export const DAILY_CAP = 600;
/** TMAP 호출 타임아웃(ms) — 화면 공통 2.5초(D-073)와 별개. 실측 0.1~0.7초, 넘으면 OSM 경로로 대체(D-075). 테스트에서만 환경 변수로 줄인다 */
export const TMAP_TIMEOUT_MS = Math.min(6000, Number(process.env.TMAP_TIMEOUT_MS) || 6000);
const PARK = { latMin: 37.5, latMax: 37.53, lonMin: 127.1, lonMax: 127.15 };

type Pt = { lat: number; lon: number };
export type RouteMapResult =
  | { source: "tmap"; distanceM: number; timeMin: number; geometry: [number, number][]; steps: string[]; stepFree: boolean }
  | { source: "osm"; reason: "no-key" | "daily-cap" | "error" | "empty" };

const cache = new Map<string, { at: number; data: RouteMapResult }>();
let counter = { date: "", n: 0 };
const todayKey = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
/** 테스트 전용: 오늘 호출 수를 지정한다(상한 도달 동작 확인) */
export function __setDailyCountForTest(n: number) {
  counter = { date: todayKey(), n };
  cache.clear();
}

const inPark = (p: Pt) => p.lat >= PARK.latMin && p.lat <= PARK.latMax && p.lon >= PARK.lonMin && p.lon <= PARK.lonMax;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : NaN);

export async function fetchTmapRoute(from: Pt, to: Pt, stepFree: boolean, key: string): Promise<RouteMapResult> {
  const r = await fetch("https://apis.openapi.sk.com/tmap/routes/pedestrian?version=1", {
    method: "POST",
    headers: { appKey: key, Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      startX: from.lon,
      startY: from.lat,
      endX: to.lon,
      endY: to.lat,
      startName: "start",
      endName: "end",
      reqCoordType: "WGS84GEO",
      resCoordType: "WGS84GEO",
      searchOption: stepFree ? 30 : 0, // 30 = 최단거리 + 계단 제외
    }),
    signal: AbortSignal.timeout(TMAP_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!r.ok) return { source: "osm", reason: "error" };
  const j = (await r.json()) as { features?: { geometry: { type: string; coordinates: number[] | number[][] }; properties: Record<string, unknown> }[] };
  const fs = j.features ?? [];
  const first = fs[0]?.properties;
  if (!first) return { source: "osm", reason: "empty" };
  const geometry: [number, number][] = [];
  const steps: string[] = [];
  for (const f of fs) {
    if (f.geometry.type === "LineString") for (const c of f.geometry.coordinates as number[][]) geometry.push([c[0], c[1]]);
    else if (f.geometry.type === "Point" && typeof f.properties.description === "string" && f.properties.description) steps.push(f.properties.description);
  }
  return { source: "tmap", distanceM: Number(first.totalDistance), timeMin: Math.max(1, Math.round(Number(first.totalTime) / 60)), geometry, steps, stepFree };
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { from?: Pt; to?: Pt; stepFree?: boolean } | null;
  const from = { lat: num(body?.from?.lat), lon: num(body?.from?.lon) };
  const to = { lat: num(body?.to?.lat), lon: num(body?.to?.lon) };
  if (!inPark(from) || !inPark(to)) return NextResponse.json({ error: "bad coords" }, { status: 400 });
  const stepFree = !!body?.stepFree;
  // TMAP_DISABLE=1: 로컬 점검(QA 스윕 등)에서 실제 TMAP 호출 없이 OSM 대체 경로를 확인할 때만 쓴다(D-075). 배포에는 두지 않는다
  const key = process.env.TMAP_DISABLE === "1" ? undefined : process.env.TMAP_APP_KEY;
  const headers = { "Cache-Control": "private, max-age=600" };
  if (!key) return NextResponse.json({ source: "osm", reason: "no-key" } satisfies RouteMapResult, { headers });
  const ck = `${from.lat.toFixed(5)},${from.lon.toFixed(5)}>${to.lat.toFixed(5)},${to.lon.toFixed(5)}:${stepFree ? 30 : 0}`;
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return NextResponse.json(hit.data, { headers });
  if (counter.date !== todayKey()) counter = { date: todayKey(), n: 0 };
  if (counter.n >= DAILY_CAP) return NextResponse.json({ source: "osm", reason: "daily-cap" } satisfies RouteMapResult, { headers });
  counter.n++;
  let data: RouteMapResult;
  try {
    data = await fetchTmapRoute(from, to, stepFree, key);
  } catch {
    data = { source: "osm", reason: "error" };
  }
  if (data.source === "tmap") cache.set(ck, { at: Date.now(), data });
  if (cache.size > 500) cache.clear();
  return NextResponse.json(data, { headers });
}
