/**
 * 좌석별 의자 높이 — 화면용 좌석(lib/seatview.ts rawSeats) 하나하나 아래의 '의자 색' 꼭짓점을 3D 모델에서 찾아
 *   그 의자 등받이 끝 높이(상위 10%)를 lib/data/seatHeights.json 에 저장한다(cm, Int16 → base64).
 *   의자가 반경 0.7m 안에 없으면(통로·출입구·벽) 그 좌석은 없는 자리로 표시(-32768) → 화면에서 뺀다.
 *   눈 둘레 0.45m 안 눈높이에 구조물(벽·기둥·출입구 터널)이 있으면 그 자리도 뺀다.
 *   층마다 높이가 달라(우리금융아트홀 옆 블록은 가운데보다 약 1.2m 높음, 핸드볼 위층은 표보다 약 1.5m 높음) 열 평균 대신 좌석별로 잰다.
 * 의자 색: KSPO DOME 2층 초록 15,91,55·노랑 170,149,6 / 핸드볼 104,104,104 / 우리 빨강 156,7,0.
 *   KSPO 3층은 구역마다 의자 색이 달라(분홍·주황·파랑·회색…) 경량 모델에서 의자와 콘크리트를 색으로 못 가름 →
 *   모든 색에서 열 표 높이 ±1.5m 안 상위 10% 를 쓰고 좌석은 빼지 않는다.
 * 사용: npx tsx scripts/seat-heights.ts   (public/models/kspodome.glb, data/raw/realistic/glb/{handball,woori}.s1.glb 필요)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { EYE_ABOVE_CHAIR, VENUE_IDS, rawSeats, type VenueId } from "../lib/seatview";

type P = { x: number; y: number; z: number };

function readChairs(path: string, colors: string[] | null): P[] {
  const b = readFileSync(path);
  const jl = b.readUInt32LE(12);
  const g = JSON.parse(b.subarray(20, 20 + jl).toString("utf8"));
  const bin = 20 + jl + 8;
  const prim = g.meshes[0].primitives[0];
  const acc = (i: number) => {
    const a = g.accessors[i];
    const v = g.bufferViews[a.bufferView];
    return { a, off: bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride: v.byteStride as number | undefined };
  };
  const Pa = acc(prim.attributes.POSITION);
  const Ca = acc(prim.attributes.COLOR_0);
  const quant = Pa.a.componentType !== 5126;
  const node = g.nodes.find((n: { mesh?: number }) => n.mesh === 0) ?? g.nodes[0];
  const [tx, ty, tz] = quant ? (node.translation ?? [0, 0, 0]) : [0, 0, 0];
  const s = quant ? (node.scale?.[0] ?? 1) : 1;
  const cSize = Ca.a.componentType === 5121 ? 1 : Ca.a.componentType === 5123 ? 2 : 4;
  const cComp = Ca.a.type === "VEC4" ? 4 : 3;
  const want = colors && new Set(colors);
  const out: P[] = [];
  for (let i = 0; i < Pa.a.count; i++) {
    const co = Ca.off + i * (Ca.stride ?? cSize * cComp);
    const rd = (k: number) => (cSize === 1 ? b[co + k] : cSize === 2 ? Math.round(b.readUInt16LE(co + 2 * k) / 257) : Math.round(b.readFloatLE(co + 4 * k) * 255));
    if (want && !want.has(`${rd(0)},${rd(1)},${rd(2)}`)) continue;
    if (quant) {
      const o = Pa.off + i * (Pa.stride ?? 6);
      out.push({ x: (b.readInt16LE(o) / 32767) * s + tx, y: (b.readInt16LE(o + 2) / 32767) * s + ty, z: (b.readInt16LE(o + 4) / 32767) * s + tz });
    } else {
      const o = Pa.off + i * (Pa.stride ?? 12);
      out.push({ x: b.readFloatLE(o), y: b.readFloatLE(o + 4), z: b.readFloatLE(o + 8) });
    }
  }
  return out;
}

/** 층별: 의자 색(null = 모든 색), 의자가 없으면 좌석을 뺄지, 열 표 높이 기준 검색 창(위 win·아래 below m — 핸드볼 위층은 아래층 의자를 잡지 않게 아래 1m) */
type TierRule = { colors: string[] | null; drop: boolean; win: number; below?: number };
const CHAIR: TierRule = { colors: null, drop: true, win: 3 };
const SRC: Record<VenueId, { file: string; tiers: Record<string, TierRule> }> = {
  kspodome: {
    file: "public/models/kspodome.glb",
    tiers: { t2: { ...CHAIR, colors: ["15,91,55", "170,149,6"] }, t3: { colors: null, drop: false, win: 1.5 } },
  },
  handball: { file: "data/raw/realistic/glb/handball.s1.glb", tiers: { t2: { ...CHAIR, colors: ["104,104,104"] }, t3: { ...CHAIR, colors: ["104,104,104"], below: 1, win: 2.5 } } },
  woori: { file: "data/raw/realistic/glb/woori.s1.glb", tiers: { t1: { ...CHAIR, colors: ["156,7,0"] }, t2: { ...CHAIR, colors: ["156,7,0"] } } },
};
const NONE = -32768;
const out: Record<string, { n: number; cm: string }> = {};

for (const id of VENUE_IDS) {
  const grids = new Map<string, Map<string, P[]>>();
  for (const [tier, rule] of Object.entries(SRC[id].tiers)) {
    const grid = new Map<string, P[]>();
    for (const p of readChairs(SRC[id].file, rule.colors)) {
      const k = `${Math.floor(p.x)},${Math.floor(p.z)}`;
      (grid.get(k) ?? grid.set(k, []).get(k)!).push(p);
    }
    grids.set(tier, grid);
  }
  // 모든 색(벽·기둥·난간·출입구 터널) — 눈 바로 옆이 막힌 자리를 빼기 위해
  const all = new Map<string, P[]>();
  for (const p of readChairs(SRC[id].file, null)) {
    const k = `${Math.floor(p.x)},${Math.floor(p.z)}`;
    (all.get(k) ?? all.set(k, []).get(k)!).push(p);
  }
  const seats = rawSeats(id);
  let walled = 0;
  const cm = new Int16Array(seats.length).fill(NONE);
  const stat: Record<string, { kept: number; all: number; shift: number[] }> = {};
  seats.forEach((s, i) => {
    const st = (stat[s.tier] ??= { kept: 0, all: 0, shift: [] });
    st.all++;
    if (s.flat) {
      cm[i] = Math.round((s.eye[1] - 1.3) * 100); // 플로어: 의자가 모델에 없음(공연마다 깔음) → 경기장 바닥 기준 그대로
      st.kept++;
      return;
    }
    const base = s.eye[1] - EYE_ABOVE_CHAIR; // 열 표 기준 의자 높이(검색 창 가운데)
    const rule = SRC[id].tiers[s.tier];
    const grid = grids.get(s.tier)!;
    const [ex, , ez] = s.eye;
    const near = (r: number) => {
      const ys: number[] = [];
      for (let gx = Math.floor(ex) - 2; gx <= Math.floor(ex) + 2; gx++)
        for (let gz = Math.floor(ez) - 2; gz <= Math.floor(ez) + 2; gz++)
          for (const p of grid.get(`${gx},${gz}`) ?? []) if (Math.hypot(p.x - ex, p.z - ez) < r && p.y < base + rule.win && p.y > base - (rule.below ?? rule.win)) ys.push(p.y);
      return ys;
    };
    // 경량 모델은 의자 꼭짓점이 듬성듬성해 0.7m 에서 못 찾으면 1.0m 까지
    let ys = near(0.7);
    if (ys.length < 4) ys = near(1.0);
    if (ys.length < 4) {
      if (!rule.drop) {
        cm[i] = Math.round(base * 100);
        st.kept++;
      }
      return;
    }
    ys.sort((a, b) => a - b);
    const top = ys[Math.floor(ys.length * 0.9)];
    // 눈(의자 위 0.55m) 둘레 0.45m 안, 눈높이 -0.25~+1.2m 에 모델 구조물이 있으면 벽·기둥에 붙은 자리 → 뺀다
    if (rule.drop) {
      const eyeY = top + EYE_ABOVE_CHAIR;
      let hits = 0;
      for (let gx = Math.floor(ex) - 1; gx <= Math.floor(ex) + 1; gx++)
        for (let gz = Math.floor(ez) - 1; gz <= Math.floor(ez) + 1; gz++)
          for (const p of all.get(`${gx},${gz}`) ?? []) if (Math.hypot(p.x - ex, p.z - ez) < 0.45 && p.y > eyeY - 0.25 && p.y < eyeY + 1.2) hits++;
      if (hits >= 3) {
        walled++;
        return;
      }
    }
    cm[i] = Math.round(top * 100);
    st.kept++;
    st.shift.push(top - base);
  });
  for (const [t, s] of Object.entries(stat)) {
    s.shift.sort((a, b) => a - b);
    const q = (f: number) => (s.shift.length ? s.shift[Math.floor(s.shift.length * f)].toFixed(2) : "-");
    console.log(`${id} ${t}: ${s.kept}/${s.all} kept, measured − row table: p10 ${q(0.1)} p50 ${q(0.5)} p90 ${q(0.9)} m`);
  }
  console.log(`${id}: ${walled} seats dropped next to walls/pillars`);
  out[id] = { n: seats.length, cm: Buffer.from(cm.buffer).toString("base64") };
}
writeFileSync("lib/data/seatHeights.json", JSON.stringify(out) + "\n");
console.log("saved lib/data/seatHeights.json");
