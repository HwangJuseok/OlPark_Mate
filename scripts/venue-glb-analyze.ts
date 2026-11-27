/**
 * 변환된 공연장 GLB(convert-glb.py 출력: 단일 메시, POSITION float32, COLOR_0)의 색깔별 분포 — 무대·객석 위치를 정하기 위한 조사
 * 사용: npx tsx scripts/venue-glb-analyze.ts <file.s1.glb> [r,g,b]
 *   색을 주면 그 색의 x·z 범위와 높이(y) 히스토그램, z 구간별 평균 높이(객석 경사)를 출력
 */
import { readFileSync } from "node:fs";

const b = readFileSync(process.argv[2]);
const jl = b.readUInt32LE(12);
const g = JSON.parse(b.subarray(20, 20 + jl).toString("utf8"));
const bin = 20 + jl + 8;
const prim = g.meshes[0].primitives[0];
const acc = (i: number) => {
  const a = g.accessors[i];
  const v = g.bufferViews[a.bufferView];
  return { a, off: bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride: v.byteStride };
};
const P = acc(prim.attributes.POSITION);
const C = acc(prim.attributes.COLOR_0);
const n = P.a.count;
const cSize = C.a.componentType === 5121 ? 1 : C.a.componentType === 5123 ? 2 : 4;
const cComp = C.a.type === "VEC4" ? 4 : 3;
const pts: { x: number; y: number; z: number; c: string }[] = [];
for (let i = 0; i < n; i++) {
  const po = P.off + i * (P.stride ?? 12);
  const co = C.off + i * (C.stride ?? cSize * cComp);
  const rd = (k: number) => (cSize === 1 ? b[co + k] : cSize === 2 ? Math.round(b.readUInt16LE(co + 2 * k) / 257) : Math.round(b.readFloatLE(co + 4 * k) * 255));
  pts.push({ x: b.readFloatLE(po), y: b.readFloatLE(po + 4), z: b.readFloatLE(po + 8), c: `${rd(0)},${rd(1)},${rd(2)}` });
}
const groups = new Map<string, typeof pts>();
for (const p of pts) (groups.get(p.c) ?? groups.set(p.c, []).get(p.c)!).push(p);
const q = (a: number[], f: number) => [...a].sort((x, y) => x - y)[Math.floor(a.length * f)];
console.log(`vertices ${n}`);
for (const [k, v] of [...groups.entries()].sort((a, c) => c[1].length - a[1].length).slice(0, 25)) {
  const xs = v.map((p) => p.x);
  const ys = v.map((p) => p.y);
  const zs = v.map((p) => p.z);
  console.log(`${k.padEnd(12)} n=${String(v.length).padStart(7)} x[${q(xs, 0.02).toFixed(1)}~${q(xs, 0.98).toFixed(1)}] y[${q(ys, 0.02).toFixed(1)}~${q(ys, 0.98).toFixed(1)}] z[${q(zs, 0.02).toFixed(1)}~${q(zs, 0.98).toFixed(1)}]`);
}
const want = process.argv[3];
if (want) {
  const v = groups.get(want) ?? [];
  const bins: Record<string, number[]> = {};
  for (const p of v) (bins[Math.floor(p.z / 2) * 2] ??= []).push(p.y);
  console.log(`\n${want}: z(2m) → median y / count`);
  console.log(Object.entries(bins).sort((a, c) => Number(a[0]) - Number(c[0])).map(([z, ys]) => `${z}:${q(ys, 0.5).toFixed(1)}/${ys.length}`).join("  "));
  const xb: Record<string, number[]> = {};
  for (const p of v) (xb[Math.floor(p.x / 2) * 2] ??= []).push(p.y);
  console.log(`x(2m) → median y / count`);
  console.log(Object.entries(xb).sort((a, c) => Number(a[0]) - Number(c[0])).map(([x, ys]) => `${x}:${q(ys, 0.5).toFixed(1)}/${ys.length}`).join("  "));
}

// --region x0 x1 : 그 x 범위 안 점들의 색별 개수와 높이 분위(무대 바닥 찾기)
const ri = process.argv.indexOf("--region");
if (ri > 0) {
  const x0 = Number(process.argv[ri + 1]);
  const x1 = Number(process.argv[ri + 2]);
  const sel = pts.filter((p) => p.x >= x0 && p.x <= x1);
  const byC = new Map<string, number[]>();
  for (const p of sel) (byC.get(p.c) ?? byC.set(p.c, []).get(p.c)!).push(p.y);
  console.log(`\nregion x[${x0}~${x1}] n=${sel.length}`);
  for (const [k, ys] of [...byC.entries()].sort((a, c) => c[1].length - a[1].length).slice(0, 10)) console.log(`${k.padEnd(12)} n=${ys.length} y p10=${q(ys, 0.1).toFixed(2)} p50=${q(ys, 0.5).toFixed(2)} p90=${q(ys, 0.9).toFixed(2)}`);
  const yb: Record<string, number> = {};
  for (const p of sel) yb[Math.round(p.y * 2) / 2] = (yb[Math.round(p.y * 2) / 2] ?? 0) + 1;
  console.log("y(0.5m) histogram:", Object.entries(yb).sort((a, c) => Number(a[0]) - Number(c[0])).map(([y, c]) => `${y}:${c}`).join(" "));
}
