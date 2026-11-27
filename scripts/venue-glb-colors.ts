/**
 * KSPO DOME GLB 꼭짓점 색별 분포(개수·높이 범위·수평 중심) — 좌석 시야 프리셋의 경기장 중심·층 높이를 정하기 위한 조사
 * 사용: npx tsx scripts/venue-glb-colors.ts public/models/kspodome.glb [r,g,b]
 *   색을 주면 그 색 꼭짓점의 높이(y) 히스토그램과 수평 반경 분포를 추가로 출력
 */
import { readFileSync } from "node:fs";

const b = readFileSync(process.argv[2]);
const jl = b.readUInt32LE(12);
const g = JSON.parse(b.subarray(20, 20 + jl).toString("utf8"));
const binStart = 20 + jl + 8;
const prim = g.meshes[0].primitives[0];
const node = g.nodes[0];
const [tx, ty, tz] = node.translation;
const s = node.scale[0];
function view(accIdx: number) {
  const a = g.accessors[accIdx];
  const bv = g.bufferViews[a.bufferView];
  return { a, off: binStart + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0), stride: bv.byteStride };
}
const P = view(prim.attributes.POSITION);
const C = view(prim.attributes.COLOR_0);
const n = P.a.count;
const pStride = P.stride ?? 6;
const cStride = C.stride ?? 4;
const groups = new Map<string, { n: number; ymin: number; ymax: number; sx: number; sz: number }>();
const pts: { x: number; y: number; z: number; c: string }[] = [];
for (let i = 0; i < n; i++) {
  const po = P.off + i * pStride;
  const x = (b.readInt16LE(po) / 32767) * s + tx;
  const y = (b.readInt16LE(po + 2) / 32767) * s + ty;
  const z = (b.readInt16LE(po + 4) / 32767) * s + tz;
  const co = C.off + i * cStride;
  const key = `${b[co]},${b[co + 1]},${b[co + 2]}`;
  const gr = groups.get(key) ?? { n: 0, ymin: Infinity, ymax: -Infinity, sx: 0, sz: 0 };
  gr.n++;
  gr.ymin = Math.min(gr.ymin, y);
  gr.ymax = Math.max(gr.ymax, y);
  gr.sx += x;
  gr.sz += z;
  groups.set(key, gr);
  pts.push({ x, y, z, c: key });
}
const top = [...groups.entries()].sort((a, c) => c[1].n - a[1].n).slice(0, 25);
for (const [k, v] of top) console.log(`${k.padEnd(12)} n=${String(v.n).padStart(6)} y[${v.ymin.toFixed(1)}~${v.ymax.toFixed(1)}] center(${(v.sx / v.n).toFixed(1)}, ${(v.sz / v.n).toFixed(1)})`);
const want = process.argv[3];
if (want) {
  const sel = pts.filter((p) => p.c === want);
  const cx = sel.reduce((a, p) => a + p.x, 0) / sel.length;
  const cz = sel.reduce((a, p) => a + p.z, 0) / sel.length;
  console.log(`\n${want}: n=${sel.length} center x=${cx.toFixed(1)} z=${cz.toFixed(1)}`);
  const hist: Record<string, number> = {};
  for (const p of sel) hist[Math.floor(p.y)] = (hist[Math.floor(p.y)] ?? 0) + 1;
  console.log("y histogram:", Object.entries(hist).sort((a, c) => Number(a[0]) - Number(c[0])).map(([k, v]) => `${k}:${v}`).join(" "));
  const rh: Record<string, number> = {};
  for (const p of sel) {
    const r = Math.round(Math.hypot(p.x - cx, p.z - cz) / 5) * 5;
    rh[r] = (rh[r] ?? 0) + 1;
  }
  console.log("radius histogram(5m):", Object.entries(rh).sort((a, c) => Number(a[0]) - Number(c[0])).map(([k, v]) => `${k}:${v}`).join(" "));
}

// 좌석 색(1층 초록·노랑, 2층 진회색) 전체의 x·z 범위 가운데 = 경기장 중심(원형 가정)
if (process.argv.includes("--center")) {
  const seat = pts.filter((p) => ["15,91,55", "170,149,6", "43,43,43"].includes(p.c));
  const xs = seat.map((p) => p.x).sort((a, c) => a - c);
  const zs = seat.map((p) => p.z).sort((a, c) => a - c);
  const q = (a: number[], f: number) => a[Math.floor(a.length * f)];
  const cx = (q(xs, 0.005) + q(xs, 0.995)) / 2;
  const cz = (q(zs, 0.005) + q(zs, 0.995)) / 2;
  console.log(`\nseat extent x[${q(xs, 0.005).toFixed(1)}~${q(xs, 0.995).toFixed(1)}] z[${q(zs, 0.005).toFixed(1)}~${q(zs, 0.995).toFixed(1)}] → arena center (${cx.toFixed(1)}, ${cz.toFixed(1)})`);
  // 방향별(45° 단위) 1층 좌석 최소 반경 = 바닥 가장자리
  const lower = pts.filter((p) => ["15,91,55", "170,149,6"].includes(p.c));
  for (let a = 0; a < 360; a += 45) {
    const inDir = lower.filter((p) => {
      const ang = ((Math.atan2(p.z - cz, p.x - cx) * 180) / Math.PI + 360) % 360;
      return Math.abs(((ang - a + 540) % 360) - 180) < 22.5;
    });
    const rs = inDir.map((p) => Math.hypot(p.x - cx, p.z - cz)).sort((x, y) => x - y);
    console.log(`dir ${a}°: lower seats n=${inDir.length} r_min=${rs.length ? rs[Math.floor(rs.length * 0.02)].toFixed(1) : "-"}`);
  }
}

// 반경별 좌석 높이 프로필(2m 구간): 의자 꼭짓점 높이의 10·50·90 분위 → 앉는 면 높이 추정
if (process.argv.includes("--profile")) {
  const CX = 106.0;
  const CZ = -72.3;
  for (const [name, colors] of [
    ["lower", ["15,91,55", "170,149,6"]],
    ["upper", ["43,43,43"]],
  ] as const) {
    const bins: Record<number, number[]> = {};
    for (const p of pts) if ((colors as readonly string[]).includes(p.c)) {
      const r = Math.floor(Math.hypot(p.x - CX, p.z - CZ) / 2) * 2;
      (bins[r] ??= []).push(p.y);
    }
    const q = (a: number[], f: number) => a.sort((x, y) => x - y)[Math.floor(a.length * f)];
    console.log(name, Object.entries(bins).filter(([, v]) => v.length > 200).map(([r, v]) => `${r}m:${q(v, 0.1).toFixed(1)}/${q(v, 0.5).toFixed(1)}/${q(v, 0.9).toFixed(1)}`).join("  "));
  }
}
