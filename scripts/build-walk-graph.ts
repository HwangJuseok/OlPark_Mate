/**
 * 공원 보행망(작은 그래프) — AI 도우미가 '내 위치/내 공연장 → 편의시설' 도보 거리를 셀 때 쓴다(2026-12-01).
 * 원자료와 규칙은 scripts/build-osm-routes.ts 와 같다: data/raw/osm-pedestrian-2026-11-29.json(OSM, ODbL), 같은 보행 도로 종류(WALK_HW),
 * 계단 없는 길은 highway=steps · wheelchair=no 를 뺀다. 도보 시간은 앱이 쓰는 같은 분속 80 m(거리 ÷ 80, 반올림, 최소 1분)로 런타임에서 낸다.
 * 출력: data/processed/walk-graph.json — nodes: [lat, lon][], edges: [a, b, 길이(m, 소수 1자리), 계단 없음 1/0][]. 생성 시각을 넣지 않아 다시 만들어도 같다.
 * 사용: npx tsx scripts/build-walk-graph.ts
 */
import { readFileSync, writeFileSync } from "node:fs";

const RAW = "data/raw/osm-pedestrian-2026-11-29.json";
const WALK_HW = new Set(["footway", "path", "pedestrian", "steps", "crossing", "corridor", "living_street", "residential", "service", "cycleway", "unclassified", "tertiary"]);
type Node = { id: number; lat: number; lon: number };
type Way = { id: number; nodes: number[]; tags?: Record<string, string> };
const osm = JSON.parse(readFileSync(RAW, "utf8")) as { osm3s: { timestamp_osm_base: string }; elements: (({ type: "node" } & Node) | ({ type: "way" } & Way))[] };
const R = 6371000;
const dist = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180, dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};
const nodes = new Map<number, Node>();
const ways: Way[] = [];
for (const e of osm.elements) {
  if (e.type === "node") nodes.set(e.id, e);
  else ways.push(e as Way);
}
const index = new Map<number, number>();
const outNodes: [number, number][] = [];
const idx = (n: Node) => {
  let i = index.get(n.id);
  if (i === undefined) {
    i = outNodes.length;
    index.set(n.id, i);
    outNodes.push([+n.lat.toFixed(6), +n.lon.toFixed(6)]);
  }
  return i;
};
const edges: [number, number, number, number][] = [];
for (const w of ways) {
  const hw = w.tags?.highway;
  if (!hw || !WALK_HW.has(hw)) continue;
  const stepFreeOk = hw !== "steps" && w.tags?.wheelchair !== "no" ? 1 : 0;
  for (let i = 1; i < w.nodes.length; i++) {
    const a = nodes.get(w.nodes[i - 1]), b = nodes.get(w.nodes[i]);
    if (!a || !b) continue;
    edges.push([idx(a), idx(b), +dist(a, b).toFixed(1), stepFreeOk]);
  }
}
const out = { source: { raw: RAW, osmDataAsOf: osm.osm3s.timestamp_osm_base, license: "ODbL (OpenStreetMap contributors)", rules: "scripts/build-osm-routes.ts 와 같은 WALK_HW · 계단 없음 = steps·wheelchair=no 제외", speedMPerMin: 80 }, nodes: outNodes, edges };
writeFileSync("data/processed/walk-graph.json", JSON.stringify(out));
console.log(`nodes ${outNodes.length} · edges ${edges.length} · ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);
