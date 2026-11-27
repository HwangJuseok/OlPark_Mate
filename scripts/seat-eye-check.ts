/**
 * 좌석 눈높이 점검 — 화면용 좌석(lib/seatview.ts)의 눈 위치 바로 아래(수평 0.6m 안) 3D 모델 꼭짓점 높이를 재서
 *   바닥(p10)·의자 등받이 끝(p90)보다 눈이 얼마나 위에 있는지 층·열별로 보여 준다(의자에 파묻힌 시점 찾기).
 *   --rows: 층·열별 의자 위 높이(p90) 중앙값을 단조 증가·3열 이동평균으로 다듬어 JSON 으로 출력(lib/seatview.ts CHAIR_TOP 표)
 * 사용: npx tsx scripts/seat-eye-check.ts [--rows]   (data/raw/realistic/glb/*.s1.glb, public/models/kspodome.glb 필요)
 */
import { readFileSync } from "node:fs";
import { VENUE_IDS, venueSeats, type VenueId } from "../lib/seatview";

type P = { x: number; y: number; z: number };
function readGlb(path: string): P[] {
  const b = readFileSync(path);
  const jl = b.readUInt32LE(12);
  const g = JSON.parse(b.subarray(20, 20 + jl).toString("utf8"));
  const bin = 20 + jl + 8;
  const prim = g.meshes[0].primitives[0];
  const a = g.accessors[prim.attributes.POSITION];
  const bv = g.bufferViews[a.bufferView];
  const off = bin + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const out: P[] = [];
  if (a.componentType === 5126) {
    const st = bv.byteStride ?? 12;
    for (let i = 0; i < a.count; i++) out.push({ x: b.readFloatLE(off + i * st), y: b.readFloatLE(off + i * st + 4), z: b.readFloatLE(off + i * st + 8) });
  } else {
    // 양자화(int16 정규화) + 노드 이동·배율 (kspodome.glb)
    const node = g.nodes.find((n: { mesh?: number }) => n.mesh === 0) ?? g.nodes[0];
    const [tx, ty, tz] = node.translation ?? [0, 0, 0];
    const s = node.scale?.[0] ?? 1;
    const st = bv.byteStride ?? 6;
    for (let i = 0; i < a.count; i++) {
      const o = off + i * st;
      out.push({ x: (b.readInt16LE(o) / 32767) * s + tx, y: (b.readInt16LE(o + 2) / 32767) * s + ty, z: (b.readInt16LE(o + 4) / 32767) * s + tz });
    }
  }
  return out;
}

const FILES: Record<VenueId, string> = {
  kspodome: "public/models/kspodome.glb",
  handball: "data/raw/realistic/glb/handball.s1.glb",
  woori: "data/raw/realistic/glb/woori.s1.glb",
};
const q = (a: number[], f: number) => a[Math.min(a.length - 1, Math.floor(a.length * f))];
const ROWS = process.argv.includes("--rows");
const table: Record<string, Record<string, number[]>> = {};

for (const id of VENUE_IDS) {
  const pts = readGlb(FILES[id]);
  // 1m 격자 색인
  const grid = new Map<string, P[]>();
  for (const p of pts) {
    const k = `${Math.floor(p.x)},${Math.floor(p.z)}`;
    (grid.get(k) ?? grid.set(k, []).get(k)!).push(p);
  }
  const seats = venueSeats(id);
  const rows = new Map<string, { above: number[]; floor: number[] }>();
  const perRow: Record<string, number[][]> = {};
  for (const [i, s] of seats.entries()) {
    if (!ROWS && i % 7) continue;
    if (ROWS && (s.tier === "floor" || i % 2)) continue;
    const [ex, ey, ez] = s.eye;
    const ys: number[] = [];
    for (let gx = Math.floor(ex) - 1; gx <= Math.floor(ex) + 1; gx++)
      for (let gz = Math.floor(ez) - 1; gz <= Math.floor(ez) + 1; gz++)
        for (const p of grid.get(`${gx},${gz}`) ?? []) if (Math.hypot(p.x - ex, p.z - ez) < 0.6 && p.y > ey - 3 && p.y < ey + 1.5) ys.push(p.y);
    if (ys.length < 3) continue;
    ys.sort((a, b) => a - b);
    ((perRow[s.tier] ??= [])[s.row - 1] ??= []).push(q(ys, 0.9));
    const band = s.tier === "floor" ? "all" : s.row <= 3 ? "1-3" : s.row <= 8 ? "4-8" : "9+";
    const k = `${s.tier} rows ${band}`;
    const r = rows.get(k) ?? rows.set(k, { above: [], floor: [] }).get(k)!;
    r.above.push(ey - q(ys, 0.9));
    r.floor.push(ey - q(ys, 0.05));
  }
  if (ROWS) {
    table[id] = {};
    for (const [tier, arr] of Object.entries(perRow)) {
      const n = arr.length;
      const med: (number | null)[] = Array.from({ length: n }, (_, r) => (arr[r]?.length ? [...arr[r]].sort((a, b) => a - b)[Math.floor(arr[r].length / 2)] : null));
      // 빈 열은 가까운 값으로 채우고, 뒤로 갈수록 낮아지지 않게(누적 최대) → 3열 이동평균
      const filled = med.map((v, r) => v ?? med.slice(r).find((x) => x !== null) ?? [...med.slice(0, r)].reverse().find((x) => x !== null) ?? 0) as number[];
      let mx = -Infinity;
      const mono = filled.map((v) => (mx = Math.max(mx, v)));
      table[id][tier] = mono.map((_, r) => {
        const w = mono.slice(Math.max(0, r - 1), r + 2);
        return Math.round((w.reduce((a, b) => a + b, 0) / w.length) * 100) / 100;
      });
    }
    continue;
  }
  console.log(`\n${id}`);
  for (const [k, r] of [...rows.entries()].sort()) {
    r.above.sort((a, b) => a - b);
    r.floor.sort((a, b) => a - b);
    console.log(`  ${k.padEnd(16)} n=${String(r.above.length).padStart(4)}  눈-의자위(p90) 중앙 ${q(r.above, 0.5).toFixed(2)}m  눈-바닥(p5) 중앙 ${q(r.floor, 0.5).toFixed(2)}m`);
  }
}
if (ROWS) console.log(JSON.stringify(table));
