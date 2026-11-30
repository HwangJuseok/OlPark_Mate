/**
 * OSM 보행 네트워크로 역 출구 → 공연장 도보 경로를 계산한다(지도 패널의 폴백 경로, C-1).
 *  - 원자료: data/raw/osm-pedestrian-2026-11-29.json (Overpass API, 2026-11-29 17:19 UTC 기준 OSM 데이터, bbox 37.5055,127.1080 ~ 37.5265,127.1425)
 *    © OpenStreetMap contributors, ODbL 1.0 — 결과 파일에도 같은 표시를 넣는다.
 *  - 네트워크: highway = footway·path·pedestrian·steps·crossing·corridor·living_street·residential·service·cycleway·unclassified·tertiary
 *  - 일반 길: 최단 경로(다익스트라). 계단 없는 길: highway=steps 와 wheelchair=no 구간 제외, 서울시 엘리베이터·리프트 위치(venueAccess.access)에서 출발
 *  - 출발점: 역 출구(OSM railway=subway_entrance, ref = 출구 번호) · 도착점: 공연장 건물 외곽(OSM building)에서 가장 가까운 네트워크 노드
 *  - 걷는 속도 80 m/분(TMAP 저장본 713 m = 9분과 같은 수준)
 *  - 도구(get_station_access 등)는 이 파일을 읽지 않는다. 지도 패널 전용.
 * 사용: npx tsx scripts/build-osm-routes.ts → data/processed/venue-routes.geojson · docs/osm-routes.md
 */
import { readFileSync, writeFileSync } from "node:fs";

type Node = { id: number; lat: number; lon: number; tags?: Record<string, string> };
type Way = { id: number; nodes: number[]; tags?: Record<string, string> };
type OSM = { osm3s: { timestamp_osm_base: string }; elements: (({ type: "node" } & Node) | ({ type: "way" } & Way))[] };
type Pt = { lat: number; lon: number };

const RAW = "data/raw/osm-pedestrian-2026-11-29.json";
const SPEED_M_PER_MIN = 80;
const WALK_HW = new Set(["footway", "path", "pedestrian", "steps", "crossing", "corridor", "living_street", "residential", "service", "cycleway", "unclassified", "tertiary"]);
// 2026-12-01(F-14): 공연장마다 가까운 2개 역만 만들던 것을 공원 둘레 5개 역 모두로 넓혔다(출구·보행로가 OSM 에 있는 조합만 경로가 나온다)
const STATIONS = ["올림픽공원", "몽촌토성", "한성백제", "방이", "둔촌오륜"];
/** 공연장 → OSM 건물 way id(없으면 TMAP 저장 좌표를 도착점으로) */
const BUILDING: Record<string, number | null> = { kspodome: 75956855, arena: 75956853, olympichall: 75956846, muselive: 75956846, woori: 75956852, lawn88: null, waterstage: 609827759 };

const R = 6371000;
const dist = (a: Pt, b: Pt) => {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180, dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};

const osm = JSON.parse(readFileSync(RAW, "utf8")) as OSM;
const nodes = new Map<number, Node>();
const ways: Way[] = [];
for (const e of osm.elements) {
  if (e.type === "node") nodes.set(e.id, e);
  else if (e.type === "way") ways.push(e);
}
type Edge = { to: number; len: number; way: Way };
const adj = new Map<number, Edge[]>();
const adjStepFree = new Map<number, Edge[]>();
const push = (m: Map<number, Edge[]>, a: number, e: Edge) => (m.get(a) ?? m.set(a, []).get(a)!).push(e);
for (const w of ways) {
  const hw = w.tags?.highway;
  if (!hw || !WALK_HW.has(hw)) continue;
  const stepFreeOk = hw !== "steps" && w.tags?.wheelchair !== "no";
  for (let i = 1; i < w.nodes.length; i++) {
    const a = nodes.get(w.nodes[i - 1]), b = nodes.get(w.nodes[i]);
    if (!a || !b) continue;
    const len = dist(a, b);
    push(adj, a.id, { to: b.id, len, way: w });
    push(adj, b.id, { to: a.id, len, way: w });
    if (stepFreeOk) {
      push(adjStepFree, a.id, { to: b.id, len, way: w });
      push(adjStepFree, b.id, { to: a.id, len, way: w });
    }
  }
}
const graphNodes = [...adj.keys()].map((id) => nodes.get(id)!);
const nearestNode = (p: Pt, pool = graphNodes, maxM = 120) => {
  let best: Node | null = null, bd = Infinity;
  for (const n of pool) {
    const d = dist(p, n);
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return best && bd <= maxM ? { node: best, snapM: bd } : null;
};
function dijkstra(g: Map<number, Edge[]>, from: number, to: number) {
  const distTo = new Map<number, number>([[from, 0]]);
  const prev = new Map<number, { id: number; way: Way }>();
  const done = new Set<number>();
  const q: [number, number][] = [[0, from]];
  while (q.length) {
    q.sort((a, b) => a[0] - b[0]);
    const [d, u] = q.shift()!;
    if (done.has(u)) continue;
    done.add(u);
    if (u === to) break;
    for (const e of g.get(u) ?? []) {
      const nd = d + e.len;
      if (nd < (distTo.get(e.to) ?? Infinity)) {
        distTo.set(e.to, nd);
        prev.set(e.to, { id: u, way: e.way });
        q.push([nd, e.to]);
      }
    }
  }
  if (!distTo.has(to)) return null;
  const path: number[] = [to];
  const waysOn: Way[] = [];
  let cur = to;
  while (cur !== from) {
    const p = prev.get(cur)!;
    waysOn.unshift(p.way);
    cur = p.id;
    path.unshift(cur);
  }
  return { lengthM: distTo.get(to)!, path, waysOn };
}

// 역·출구·엘리베이터, 공연장 도착점 — 비공개 저장본이 필요하다(공개 대체 파일에는 venues 가 없다, D-072)
const VA = JSON.parse(readFileSync("data/processed/venueAccess.json", "utf8")) as {
  stations: Record<string, { name: string; lines: string; lat: number; lon: number }>;
  access: Record<string, { station: string; elevators: Pt[]; lifts: Pt[] }>;
  venues: Record<string, { lat: number; lon: number; routes: { station: string; distanceM: number; timeMin: number; stepFree?: { distanceM: number; timeMin: number } }[] }>;
};
const stationPt = Object.fromEntries(Object.values(VA.stations).map((s) => [s.name, s]));
const entrances = osm.elements.filter((e): e is { type: "node" } & Node => e.type === "node" && e.tags?.railway === "subway_entrance");
const exitsOf = (st: string) =>
  entrances
    .filter((e) => dist(e, stationPt[st]) < 260)
    .map((e) => ({ ref: e.tags?.ref ?? "?", lat: e.lat, lon: e.lon, wheelchair: e.tags?.wheelchair }))
    .sort((a, b) => Number(a.ref) - Number(b.ref));
const accessOf = (st: string) => Object.values(VA.access).find((a) => a.station === st);

type Feature = {
  type: "Feature";
  properties: { venue: string; station: string; lines: string; kind: "normal" | "stepFree"; fromType: "exit" | "elevator" | "lift"; fromLabel: string; distanceM: number; timeMin: number; via: string[]; best: boolean; snapM: number };
  geometry: { type: "LineString"; coordinates: [number, number][] };
};
const features: Feature[] = [];
const compare: { venue: string; station: string; kind: string; osm: number; tmap: number; diffPct: number }[] = [];
const viaNames = (waysOn: Way[]) => {
  const out: string[] = [];
  for (const w of waysOn) {
    const n = w.tags?.name ?? (w.tags?.highway === "steps" ? "계단" : "");
    if (n && out.at(-1) !== n) out.push(n);
  }
  return out;
};
for (const [venue, v] of Object.entries(VA.venues)) {
  // 도착점: 건물 외곽에 가장 가까운 네트워크 노드
  let target: { node: Node; snapM: number } | null = null;
  const bid = BUILDING[venue];
  if (bid) {
    const b = ways.find((w) => w.id === bid);
    if (b) {
      let bd = Infinity;
      for (const nid of b.nodes) {
        const bn = nodes.get(nid);
        if (!bn) continue;
        const nn = nearestNode(bn, graphNodes, 80);
        if (nn && nn.snapM < bd) {
          bd = nn.snapM;
          target = nn;
        }
      }
    }
  }
  if (!target) target = nearestNode(v, graphNodes, 150);
  if (!target) {
    console.warn("도착점 없음", venue);
    continue;
  }
  const stations = v.routes.map((r) => r.station).filter((s) => STATIONS.includes(s));
  for (const st of stations) {
    const lines = stationPt[st].lines;
    const saved = v.routes.find((r) => r.station === st)!;
    const starts: { kind: "normal" | "stepFree"; fromType: Feature["properties"]["fromType"]; label: string; pt: Pt }[] = [
      ...exitsOf(st).map((e) => ({ kind: "normal" as const, fromType: "exit" as const, label: `${e.ref}번 출구`, pt: e })),
      ...(accessOf(st)?.elevators ?? []).map((p, i) => ({ kind: "stepFree" as const, fromType: "elevator" as const, label: `엘리베이터${i + 1}`, pt: p })),
      ...(accessOf(st)?.lifts ?? []).map((p, i) => ({ kind: "stepFree" as const, fromType: "lift" as const, label: `휠체어 리프트${i + 1}`, pt: p })),
    ];
    const got: Feature[] = [];
    for (const s of starts) {
      const g = s.kind === "stepFree" ? adjStepFree : adj;
      const from = nearestNode(s.pt, [...g.keys()].map((id) => nodes.get(id)!), 120);
      if (!from) continue;
      const r = dijkstra(g, from.node.id, target.node.id);
      if (!r) continue;
      // 거리 = 실제로 그리는 선(출발점 → 네트워크 경로 → 공연장 좌표)의 길이 — 화면의 숫자와 선이 같은 출처가 되도록
      const coords: [number, number][] = [[s.pt.lon, s.pt.lat], ...r.path.map((id) => [nodes.get(id)!.lon, nodes.get(id)!.lat] as [number, number]), [v.lon, v.lat]];
      const lengthM = Math.round(coords.slice(1).reduce((acc, c, i) => acc + dist({ lon: coords[i][0], lat: coords[i][1] }, { lon: c[0], lat: c[1] }), 0));
      got.push({
        type: "Feature",
        properties: { venue, station: st, lines, kind: s.kind, fromType: s.fromType, fromLabel: s.label, distanceM: lengthM, timeMin: Math.max(1, Math.round(lengthM / SPEED_M_PER_MIN)), via: viaNames(r.waysOn), best: false, snapM: Math.round(from.snapM + target.snapM) },
        geometry: { type: "LineString", coordinates: coords },
      });
    }
    for (const kind of ["normal", "stepFree"] as const) {
      const c = got.filter((f) => f.properties.kind === kind).sort((a, b) => a.properties.distanceM - b.properties.distanceM);
      if (!c.length) continue;
      c[0].properties.best = true;
      const tm = kind === "normal" ? saved.distanceM : saved.stepFree?.distanceM;
      if (tm) compare.push({ venue, station: st, kind, osm: c[0].properties.distanceM, tmap: tm, diffPct: Math.round(((c[0].properties.distanceM - tm) / tm) * 100) });
    }
    features.push(...got);
  }
}
const out = {
  type: "FeatureCollection",
  attribution: "© OpenStreetMap contributors (ODbL 1.0) — https://www.openstreetmap.org/copyright",
  source: { raw: RAW, osmDataAsOf: osm.osm3s.timestamp_osm_base, fetched: "2026-11-29", network: [...WALK_HW], speedMPerMin: SPEED_M_PER_MIN, elevatorsLifts: "서울특별시 지하철역 엘리베이터·출입구 리프트 위치(data/processed/venueAccess.json access)" },
  generatedBy: "npx tsx scripts/build-osm-routes.ts",
  features,
};
writeFileSync("data/processed/venue-routes.geojson", JSON.stringify(out) + "\n");
const big = compare.filter((c) => Math.abs(c.diffPct) > 10);
const md = [
  "# 지도용 도보 경로: OSM 계산 경로(폴백)와 출처",
  "",
  `\`npx tsx scripts/build-osm-routes.ts\` 출력(${new Date().toISOString()}). 결과 파일 \`data/processed/venue-routes.geojson\`(경로 ${features.length}개).`,
  "",
  "## 원자료와 라이선스",
  `- 원자료: \`${RAW}\` — Overpass API로 2026-11-29에 받음(OSM 데이터 기준 시각 ${osm.osm3s.timestamp_osm_base}). 범위 37.5055,127.1080 ~ 37.5265,127.1425.`,
  "- **© OpenStreetMap contributors, ODbL 1.0**. 의무: 출처 표시(지도·경로·문서에 'OpenStreetMap 기여자' 표시), 이 데이터에서 파생한 데이터베이스(경로 파일)를 공개 배포할 때 같은 조건(ODbL)으로 제공. 결과 파일에 attribution 과 출처를 넣었고, 저장소가 공개이므로 파생 파일도 함께 공개된다.",
  "- 지도 타일: OSM 표준 타일(tile.openstreetmap.org). [타일 사용 정책](https://operations.osmfoundation.org/policies/tiles/)에 따라 출처를 지도 위에 표시하고, 요청은 사용자 브라우저에서 보통 수준으로만 나간다(대량 사전 내려받기 없음).",
  "",
  "## 계산 방법",
  `- 네트워크: highway = ${[...WALK_HW].join("·")}. 일반 길은 최단 경로, 계단 없는 길은 \`highway=steps\`·\`wheelchair=no\` 구간을 빼고 서울시 엘리베이터·리프트 위치에서 출발.`,
  "- 출발점: OSM 지하철 출구 노드(railway=subway_entrance, ref=출구 번호). 도착점: 공연장 건물(OSM building) 외곽에서 가장 가까운 네트워크 노드(88잔디마당은 TMAP 저장 좌표).",
  `- 거리 = 화면에 그리는 선(출발점 → 네트워크 경로 → 공연장 좌표) 자체의 길이. 시간 = 거리 ÷ ${SPEED_M_PER_MIN} m/분(반올림, 최소 1분).`,
  "- 도구(`get_station_access`·`plan_trip_home`)는 이 파일을 읽지 않는다. 지도 패널에서 TMAP 실시간 경로를 못 받을 때만 쓴다.",
  "",
  "## TMAP 저장본과의 거리 비교(가장 짧은 출구 기준)",
  "",
  "| 공연장 | 역 | 종류 | OSM m | TMAP m | 차이 |",
  "|---|---|---|---|---|---|",
  ...compare.map((c) => `| ${c.venue} | ${c.station} | ${c.kind} | ${c.osm} | ${c.tmap} | ${c.diffPct > 0 ? "+" : ""}${c.diffPct}% |`),
  "",
  `10% 넘게 다른 쌍 ${big.length}개: ${big.map((c) => `${c.venue}·${c.station}·${c.kind} ${c.diffPct > 0 ? "+" : ""}${c.diffPct}%`).join(", ") || "없음"}. 출발점이 다르다(TMAP 저장본은 역 대표 좌표, OSM 경로는 가장 가까운 출구)는 점이 가장 큰 이유다.`,
  "",
];
writeFileSync("docs/osm-routes.md", md.join("\n"));
console.log(JSON.stringify({ features: features.length, compare, big: big.length }, null, 1));
