import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * 공원 보행망 위 도보 거리(2026-12-01) — data/processed/walk-graph.json(scripts/build-walk-graph.ts, OSM 보행로)에서
 * 출발점 → 각 목표점의 최단 보행 거리를 센다. 거리 = 출발점에서 가까운 보행로 점까지 + 보행로 경로 + 목표점까지(scripts/build-osm-routes.ts 와 같은 정의),
 * 시간 = 거리 ÷ 80 m/분(반올림, 최소 1분 — 앱의 OSM 경로와 같은 분속). 보행로에서 120 m 넘게 떨어진 점은 계산하지 않는다(null).
 */
export type Pt = { lat: number; lon: number };
export const WALK_M_PER_MIN = 80;
const SNAP_MAX_M = 120;

const R = 6371000;
export function straightM(a: Pt, b: Pt) {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180, dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

type Graph = { nodes: [number, number][]; adj: { all: [number, number][][]; stepFree: [number, number][][] } };
let G: Graph | null | undefined;
function graph(): Graph | null {
  if (G !== undefined) return G;
  try {
    const raw = JSON.parse(readFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), "data/processed/walk-graph.json"), "utf8")) as { nodes: [number, number][]; edges: [number, number, number, number][] };
    const all: [number, number][][] = raw.nodes.map(() => []);
    const stepFree: [number, number][][] = raw.nodes.map(() => []);
    for (const [a, b, len, ok] of raw.edges) {
      all[a].push([b, len]);
      all[b].push([a, len]);
      if (ok) {
        stepFree[a].push([b, len]);
        stepFree[b].push([a, len]);
      }
    }
    G = { nodes: raw.nodes, adj: { all, stepFree } };
  } catch {
    G = null;
  }
  return G;
}

function nearest(g: Graph, p: Pt, adj: [number, number][][]) {
  let best = -1, bd = Infinity;
  for (let i = 0; i < g.nodes.length; i++) {
    if (!adj[i].length) continue;
    const d = straightM(p, { lat: g.nodes[i][0], lon: g.nodes[i][1] });
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best >= 0 && bd <= SNAP_MAX_M ? { i: best, snapM: bd } : null;
}

/** 출발점에서 목표점들까지 보행 거리(m)·시간(분). 계산할 수 없으면 그 목표는 null */
export function walkFrom(from: Pt, targets: Pt[], stepFree = false): ({ meters: number; minutes: number } | null)[] {
  const g = graph();
  if (!g) return targets.map(() => null);
  const adj = stepFree ? g.adj.stepFree : g.adj.all;
  const s = nearest(g, from, adj);
  if (!s) return targets.map(() => null);
  // 다익스트라(이진 힙)
  const dist = new Float64Array(g.nodes.length).fill(Infinity);
  dist[s.i] = 0;
  const heap: [number, number][] = [[0, s.i]];
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1, r = l + 1;
        let m = k;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === k) break;
        [heap[k], heap[m]] = [heap[m], heap[k]];
        k = m;
      }
    }
    return top;
  };
  const push = (x: [number, number]) => {
    heap.push(x);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heap[p][0] <= heap[k][0]) break;
      [heap[p], heap[k]] = [heap[k], heap[p]];
      k = p;
    }
  };
  while (heap.length) {
    const [d, u] = pop();
    if (d > dist[u]) continue;
    for (const [v, len] of adj[u]) {
      const nd = d + len;
      if (nd < dist[v]) {
        dist[v] = nd;
        push([nd, v]);
      }
    }
  }
  return targets.map((t) => {
    const e = nearest(g, t, adj);
    if (!e || !Number.isFinite(dist[e.i])) return null;
    const meters = Math.round(s.snapM + dist[e.i] + e.snapM);
    return { meters, minutes: Math.max(1, Math.round(meters / WALK_M_PER_MIN)) };
  });
}
