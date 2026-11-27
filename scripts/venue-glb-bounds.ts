/**
 * GLB 의 메시별 월드 좌표 경계(노드 변환·양자화 반영)를 출력 — 좌석 시야 프리셋 좌표를 정하기 위한 조사
 * 사용: npx tsx scripts/venue-glb-bounds.ts public/models/kspodome.glb
 */
import { readFileSync } from "node:fs";

type Mat = number[]; // column-major 4x4
const I: Mat = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mul = (a: Mat, b: Mat): Mat => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
function local(n: { matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }): Mat {
  if (n.matrix) return n.matrix;
  const [tx, ty, tz] = n.translation ?? [0, 0, 0];
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = n.scale ?? [1, 1, 1];
  const r = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
  return [r[0] * sx, r[1] * sx, r[2] * sx, 0, r[3] * sy, r[4] * sy, r[5] * sy, 0, r[6] * sz, r[7] * sz, r[8] * sz, 0, tx, ty, tz, 1];
}
const apply = (m: Mat, p: number[]) => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);

const buf = readFileSync(process.argv[2]);
const jsonLen = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
const out: { mesh: string; mat: string; n: number; min: number[]; max: number[] }[] = [];
function walk(idx: number, parent: Mat) {
  const node = gltf.nodes[idx];
  const m = mul(parent, local(node));
  if (node.mesh !== undefined) {
    const mesh = gltf.meshes[node.mesh];
    for (const prim of mesh.primitives) {
      const acc = gltf.accessors[prim.attributes.POSITION];
      if (!acc.min || !acc.max) continue;
      // 양자화(normalized 정수)면 min/max 는 정수 범위 → normalized 면 /32767 등
      const norm = acc.normalized ? (acc.componentType === 5122 ? 32767 : acc.componentType === 5120 ? 127 : acc.componentType === 5123 ? 65535 : 255) : 1;
      const lo = acc.min.map((v: number) => v / norm);
      const hi = acc.max.map((v: number) => v / norm);
      const corners: number[][] = [];
      for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) corners.push(apply(m, [x, y, z]));
      const min = [0, 1, 2].map((i) => Math.min(...corners.map((c) => c[i])));
      const max = [0, 1, 2].map((i) => Math.max(...corners.map((c) => c[i])));
      const mat = prim.material !== undefined ? gltf.materials[prim.material]?.name ?? String(prim.material) : "-";
      const col = prim.material !== undefined ? gltf.materials[prim.material]?.pbrMetallicRoughness?.baseColorFactor?.slice(0, 3).map((v: number) => Math.round(v * 255)).join(",") : "";
      out.push({ mesh: mesh.name ?? String(node.mesh), mat: `${mat}(${col})`, n: acc.count, min, max });
    }
  }
  for (const c of node.children ?? []) walk(c, m);
}
for (const r of gltf.scenes[gltf.scene ?? 0].nodes) walk(r, I);
const f = (v: number[]) => v.map((x) => x.toFixed(1)).join(",");
out.sort((a, b) => b.n - a.n);
console.log(`primitives ${out.length}`);
for (const o of out.slice(0, 45)) console.log(`${o.n.toString().padStart(7)} ${o.mat.padEnd(22)} min[${f(o.min)}] max[${f(o.max)}]`);
