/**
 * 좌석 시야 — 공연장 정의 · 좌석 생성 · 시야 계산. 단위 m, 각 3D 모델 좌표(y 위쪽).
 *
 * 근거(모델 분석, 2026-11-28 — scripts/venue-glb-colors.ts, scripts/venue-glb-analyze.ts, 의자 꼭짓점 2~4m 격자 중앙값):
 *  KSPO DOME(kspodome.glb): 중심 (106.0, -72.3), 바닥 0m·반경 24m. 2층(아래 관람석) 반경 24~42m·의자 1.0→5.0m,
 *    3층(위 관람석) 반경 46~58m·6.6→11.9m. 모델에 무대가 없어 경기장 한쪽(-z) 끝에 무대를 세운다.
 *  핸드볼경기장(handball.glb, 원본 79MB→1MB): 경기장 바닥 -1.3m, 타원형 관람석(안쪽 끝 x ±29m·z ±21.5m),
 *    아래층 의자 3.3→6.3m(깊이 0~8.5m), 위층 8.8→11m(깊이 10~14m). 무대 없음 → -x 끝에 세운다.
 *  우리금융아트홀(woori.glb, 170MB→3.4MB): 극장형. 무대 앞 x≈-20(무대 바닥 약 -0.4m, +x 쪽),
 *    1층 객석 x -22→-39 에서 의자 -2.0→2.3m, 2층 발코니 x -40→-46 에서 7.6→11.7m, 객석 가운데 z≈-3.6. 실제 무대가 있다.
 * 좌석 번호 체계는 화면용(실제 티켓의 구역·열·번호와 다를 수 있음).
 */
import SEAT_HEIGHTS from "./data/seatHeights.json";

export type V3 = [number, number, number];
export type Layout = "end" | "thrust";
/** 내 자세 — 앞사람도 같은 자세라고 본다(앉는 공연은 다 같이 앉고, 스탠딩 공연은 다 같이 선다) */
export type Posture = "sit" | "stand";
export type TierKey = "floor" | "t1" | "t2" | "t3";
export type VenueId = "kspodome" | "handball" | "woori";

export interface BuiltStage {
  center: [number, number]; // 무대 단 가운데 x,z
  floorY: number; // 경기장 바닥 높이
  w: number; // 폭
  d: number; // 깊이
  deck: number; // 무대 높이
  facing: [number, number]; // 무대 → 객석 방향 단위벡터 x,z
  thrustLen: number; // 돌출무대 길이(무대 앞에서)
}

export interface Seat {
  key: string;
  tier: TierKey;
  section: string;
  row: number;
  num: number;
  eye: V3; // 앉은 눈높이
  riser: number; // 앞줄과 높이차
  pitch: number; // 줄 간격
  flat: boolean; // 평평한 바닥(플로어)
}

export interface VenueDef {
  id: VenueId;
  src: string;
  sizeMB: number;
  stage?: BuiltStage; // 직접 세우는 무대(없으면 모델의 실제 무대)
  /** 극장처럼 무대가 고정된 곳의 무대 위 사람 위치(발) */
  fixedFocus?: V3;
  facing: [number, number];
  overviewTarget: V3;
  overviewRadius: number;
  clipY: number; // 전체 보기에서 지붕을 잘라 내는 높이
  tiers: TierKey[];
  reps: { id: string; near: V3 }[];
}

/**
 * 층·열별 의자 등받이 위 높이(m) — 각 좌석 위치 수평 0.6m 안 3D 모델 꼭짓점의 상위 10% 높이, 열마다 중앙값,
 * 뒤로 갈수록 낮아지지 않게 다듬고 3열 이동평균(scripts/seat-eye-check.ts --rows, 2026-11-28).
 * 처음엔 2m 구간 의자 높이 중앙값 + 0.8m 로 눈높이를 잡았는데, 구간 이름이 아래 끝이라 1m 밀리고(우리 2층은 의자보다 낮은 눈)
 * 3층·핸드볼은 의자보다 1.3~2.6m 떠 있어서, 모델에서 열마다 직접 잰 값으로 바꿨다.
 */
const CHAIR_TOP: Record<VenueId, Partial<Record<TierKey, number[]>>> = {
  kspodome: {
    t2: [1.33, 1.42, 1.64, 1.84, 2.06, 2.26, 2.46, 2.66, 2.86, 3.04, 3.26, 3.45, 3.68, 3.87, 4.07, 4.27, 4.47, 4.67, 4.87, 4.96],
    t3: [6.17, 6.36, 6.71, 7.07, 7.41, 7.72, 8.08, 8.47, 8.75, 9.14, 9.54, 10.17, 10.46],
  },
  handball: {
    t2: [3.63, 3.63, 3.63, 3.63, 3.63, 4.17, 4.79, 5.41, 5.49, 5.49],
    t3: [7.17, 7.37, 7.78, 8.25, 8.77, 9.03],
  },
  woori: {
    t1: [-1.69, -1.66, -1.59, -1.41, -1.23, -1.04, -0.87, -0.65, -0.42, -0.18, 0.03, 0.55, 0.97, 1.46, 1.68, 2.02, 2.39, 2.57],
    t2: [9.93, 10.2, 10.68, 11.04, 11.43, 11.74, 11.97],
  },
};
/** 앉은 눈높이 = 의자 등받이 위 0.55m(바닥에서 약 1.4m — 허리를 펴고 앉은 눈높이, 의자에 파묻혀 보이지 않게 조금 높게) */
export const EYE_ABOVE_CHAIR = 0.55;
/** 플로어(평평한 바닥) 앉은 눈높이 */
const FLOOR_EYE = 1.3;
const chair = (v: VenueId, t: TierKey, row: number) => {
  const tb = CHAIR_TOP[v][t]!;
  const y = tb[Math.min(row, tb.length) - 1];
  // 가림 계산의 한 줄 높이차는 층 평균(열마다 잰 값은 들쭉날쭉해 앞쪽 몇 열이 평평하게 잡히기도 함)
  return { y, riser: row === 1 ? 0 : (tb[tb.length - 1] - tb[0]) / (tb.length - 1) };
};

// ---------------- KSPO DOME ----------------
const K = { cx: 106.0, cz: -72.3 };

// ---------------- 핸드볼경기장 ----------------
const H = { cx: -0.5, cz: 0.2, floor: -1.3, a: 29, b: 21.5 };

// ---------------- 우리금융아트홀 ----------------
const W = { cz: -3.6 };

export const VENUES: Record<VenueId, VenueDef> = {
  kspodome: {
    id: "kspodome",
    src: "/models/kspodome.glb",
    sizeMB: 7.9,
    stage: { center: [K.cx, K.cz - 18.2], floorY: 0, w: 26, d: 9, deck: 1.6, facing: [0, 1], thrustLen: 12.7 },
    facing: [0, 1],
    overviewTarget: [K.cx, 2, K.cz + 4],
    overviewRadius: 115,
    clipY: 14,
    tiers: ["floor", "t2", "t3"],
    reps: [
      { id: "floorFront", near: [K.cx, 1.2, K.cz - 9] },
      { id: "t2Front", near: [K.cx, 4, K.cz + 34] },
      { id: "t2Side", near: [K.cx + 34, 4, K.cz - 4] },
      { id: "t3Front", near: [K.cx, 10, K.cz + 53] },
      { id: "t3Side", near: [K.cx + 53, 10, K.cz - 4] },
    ],
  },
  handball: {
    id: "handball",
    src: "/models/handball.glb",
    sizeMB: 1.0,
    stage: { center: [-23, H.cz], floorY: H.floor, w: 22, d: 8, deck: 1.6, facing: [1, 0], thrustLen: 12 },
    facing: [1, 0],
    overviewTarget: [H.cx, 2, H.cz],
    overviewRadius: 95,
    clipY: 13,
    tiers: ["floor", "t2", "t3"],
    reps: [
      { id: "floorFront", near: [-15, 0, H.cz] },
      { id: "t2Front", near: [33, 5, H.cz] },
      { id: "t2Side", near: [H.cx, 5, -26] },
      { id: "t3Front", near: [40, 10, -9] }, // 가운데(z≈0)는 출입구 터널 옆이라 한 구역 옆 가운데 자리
      { id: "t3Side", near: [H.cx, 10, -34] },
    ],
  },
  woori: {
    id: "woori",
    src: "/models/woori.glb",
    sizeMB: 3.4,
    fixedFocus: [-16, -0.4, W.cz],
    facing: [-1, 0],
    overviewTarget: [-31, 1, W.cz],
    overviewRadius: 46,
    clipY: 13,
    tiers: ["t1", "t2"],
    reps: [
      { id: "w1Front", near: [-23.5, -1, W.cz] },
      { id: "w1Mid", near: [-30, 0, W.cz] },
      { id: "w1Back", near: [-37.5, 2.5, W.cz] },
      { id: "w1Side", near: [-30, 0, W.cz + 10] },
      { id: "w2", near: [-42, 9.5, W.cz] },
    ],
  },
};

export const VENUE_IDS: VenueId[] = ["kspodome", "handball", "woori"];

/** 이벤트 공연장 id(lib/data/venues.ts) → 3D 공연장 */
export const EVENT_VENUE_TO_SEATVIEW: Record<string, VenueId> = { kspodome: "kspodome", arena: "handball", woori: "woori" };

// ---------------- 좌석 생성 ----------------
function floorBlock(out: Seat[], o: { origin: [number, number]; fwd: [number, number]; y: number; rows: number; width: number; perBlock: number; pitch: number }) {
  // fwd: 무대에서 멀어지는 방향. 번호는 무대를 보고 왼쪽→오른쪽
  const right: [number, number] = [o.fwd[1], -o.fwd[0]];
  const bw = o.width / 3;
  ["A", "B", "C"].forEach((b, bi) => {
    for (let r = 1; r <= o.rows; r++)
      for (let n = 1; n <= o.perBlock; n++) {
        const s = -o.width / 2 + bi * bw + (n - 0.5) * (bw / o.perBlock);
        const f = (r - 1) * o.pitch;
        out.push({
          key: `floor-${b}-${r}-${n}`,
          tier: "floor",
          section: b,
          row: r,
          num: n,
          eye: [o.origin[0] + o.fwd[0] * f + right[0] * s, o.y + FLOOR_EYE, o.origin[1] + o.fwd[1] * f + right[1] * s],
          riser: 0,
          pitch: o.pitch,
          flat: true,
        });
      }
  });
}

function genKspo(): Seat[] {
  const out: Seat[] = [];
  floorBlock(out, { origin: [K.cx, K.cz - 11.7], fwd: [0, 1], y: 0, rows: 30, width: 28, perBlock: 17, pitch: 0.9 });
  const tiers = { t2: { sections: 10, span: 140, r0: 25, rows: 20 }, t3: { sections: 12, span: 150, r0: 47, rows: 13 } } as const;
  for (const t of ["t2", "t3"] as const) {
    const T = tiers[t];
    const step = (2 * T.span) / T.sections;
    for (let s = 1; s <= T.sections; s++) {
      const a0 = -T.span + (s - 1) * step;
      for (let r = 1; r <= T.rows; r++) {
        const rad = T.r0 + (r - 1) * 0.85;
        const { y, riser } = chair("kspodome", t, r);
        const count = Math.max(4, Math.floor((step * Math.PI * rad) / 180 / 0.55));
        for (let n = 1; n <= count; n++) {
          const a = ((a0 + (step * (n - 0.5)) / count) * Math.PI) / 180;
          out.push({ key: `${t}-${s}-${r}-${n}`, tier: t, section: String(s), row: r, num: n, eye: [K.cx - rad * Math.sin(a), y + EYE_ABOVE_CHAIR, K.cz + rad * Math.cos(a)], riser, pitch: 0.85, flat: false });
        }
      }
    }
  }
  return out;
}

function genHandball(): Seat[] {
  const out: Seat[] = [];
  floorBlock(out, { origin: [-17, H.cz], fwd: [1, 0], y: H.floor, rows: 24, width: 30, perBlock: 17, pitch: 0.9 });
  // 타원 관람석: φ=0 이 무대 맞은편(+x), 무대 뒤(±145° 바깥)는 비움
  const tiers = {
    t2: { sections: 10, span: 145, d0: 0, rows: 10 },
    t3: { sections: 10, span: 145, d0: 10, rows: 6 },
  } as const;
  for (const t of ["t2", "t3"] as const) {
    const T = tiers[t];
    const step = (2 * T.span) / T.sections;
    for (let s = 1; s <= T.sections; s++) {
      const a0 = T.span - (s - 1) * step;
      for (let r = 1; r <= T.rows; r++) {
        const d = T.d0 + (r - 1) * 0.85;
        const ax = H.a + d;
        const bz = H.b + d;
        // 호 길이(근사): 라마누잔 타원 둘레 × 각 비율
        const arc = (Math.PI * (3 * (ax + bz) - Math.sqrt((3 * ax + bz) * (ax + 3 * bz))) * step) / 360;
        const count = Math.max(4, Math.floor(arc / 0.55));
        const { y, riser } = chair("handball", t, r);
        for (let n = 1; n <= count; n++) {
          const a = ((a0 - (step * (n - 0.5)) / count) * Math.PI) / 180;
          out.push({ key: `${t}-${s}-${r}-${n}`, tier: t, section: String(s), row: r, num: n, eye: [H.cx + ax * Math.cos(a), y + EYE_ABOVE_CHAIR, H.cz + bz * Math.sin(a)], riser, pitch: 0.85, flat: false });
        }
      }
    }
  }
  return out;
}

function genWoori(): Seat[] {
  const out: Seat[] = [];
  const tiers = {
    t1: { x0: 22.5, rows: 18, half0: 9.5, half1: 12.5 },
    t2: { x0: 40, rows: 7, half0: 12, half1: 12.5 },
  } as const;
  for (const t of ["t1", "t2"] as const) {
    const T = tiers[t];
    for (let r = 1; r <= T.rows; r++) {
      const dist = T.x0 + (r - 1) * 0.92;
      const { y, riser } = chair("woori", t, r);
      const half = T.half0 + ((T.half1 - T.half0) * (r - 1)) / Math.max(1, T.rows - 1);
      const bw = (2 * half - 2) / 3; // 통로 1m 두 개
      ["A", "B", "C"].forEach((b, bi) => {
        const count = Math.floor(bw / 0.52);
        for (let n = 1; n <= count; n++) {
          // 무대(+x)를 보고 왼쪽 = +z
          const s = half - bi * (bw + 1) - (n - 0.5) * (bw / count);
          out.push({ key: `${t}-${b}-${r}-${n}`, tier: t, section: b, row: r, num: n, eye: [-dist, y + EYE_ABOVE_CHAIR, W.cz + s], riser, pitch: 0.92, flat: false });
        }
      });
    }
  }
  return out;
}

/** 배치만 만든 좌석(높이는 열 표 기준) — scripts/seat-heights.ts 가 이 순서대로 좌석별 의자 높이를 잰다 */
export function rawSeats(id: VenueId): Seat[] {
  return id === "kspodome" ? genKspo() : id === "handball" ? genHandball() : genWoori();
}

function decodeHeights(id: VenueId, n: number): Int16Array | null {
  const h = (SEAT_HEIGHTS as Record<string, { n: number; cm: string } | undefined>)[id];
  if (!h || h.n !== n) return null; // 배치가 바뀌었는데 다시 재지 않았으면 열 표로
  const bin = atob(h.cm);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Int16Array(bytes.buffer);
}

const cache = new Map<VenueId, Seat[]>();
/**
 * 화면에 쓰는 좌석: 좌석마다 3D 모델에서 잰 의자 등받이 끝 + 0.55m 를 눈높이로(lib/data/seatHeights.json),
 * 의자가 없는 자리(통로·출입구·벽)는 빼고, 열마다 번호를 1부터 다시 매긴다.
 */
export function venueSeats(id: VenueId): Seat[] {
  if (cache.has(id)) return cache.get(id)!;
  const raw = rawSeats(id);
  const cm = decodeHeights(id, raw.length);
  let seats = raw;
  if (cm) {
    seats = [];
    raw.forEach((s, i) => {
      if (cm[i] === -32768) return;
      const y = cm[i] / 100;
      seats.push({ ...s, eye: [s.eye[0], s.flat ? s.eye[1] : y + EYE_ABOVE_CHAIR, s.eye[2]] });
    });
    const count = new Map<string, number>();
    seats = seats.map((s) => {
      const k = `${s.tier}-${s.section}-${s.row}`;
      const num = (count.get(k) ?? 0) + 1;
      count.set(k, num);
      return { ...s, num, key: `${k}-${num}` };
    });
  }
  cache.set(id, seats);
  return seats;
}

export interface TierIndex {
  sections: string[];
  rows: Record<string, number>; // 구역 → 열 수
  max: Record<string, number>; // "구역-열" → 번호 수
}
/** 층별 구역·열 수·줄별 번호 수(좌석 찾기 폼용) */
export function seatIndex(seats: Seat[]): Partial<Record<TierKey, TierIndex>> {
  const idx: Partial<Record<TierKey, TierIndex>> = {};
  for (const s of seats) {
    const e = (idx[s.tier] ??= { sections: [], rows: {}, max: {} });
    if (!e.sections.includes(s.section)) e.sections.push(s.section);
    e.rows[s.section] = Math.max(e.rows[s.section] ?? 0, s.row);
    const k = `${s.section}-${s.row}`;
    e.max[k] = Math.max(e.max[k] ?? 0, s.num);
  }
  return idx;
}

export function nearestSeat(seats: Seat[], p: V3, hidden?: Set<number>): number {
  let best = 0;
  let bd = Infinity;
  seats.forEach((s, i) => {
    if (hidden?.has(i)) return;
    const d = (s.eye[0] - p[0]) ** 2 + (s.eye[1] - p[1]) ** 2 * 4 + (s.eye[2] - p[2]) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}

// ---------------- 무대 ----------------
/** 무대 위 사람(발) 위치 — 끝무대는 무대 앞에서 2.5m 안쪽, 돌출무대는 돌출 끝 */
export function focusOf(v: VenueDef, layout: Layout): V3 {
  if (!v.stage) return v.fixedFocus!;
  const s = v.stage;
  const along = layout === "thrust" ? s.d / 2 + s.thrustLen - 1.5 : s.d / 2 - 2.5;
  return [s.center[0] + s.facing[0] * along, s.floorY + s.deck, s.center[1] + s.facing[1] * along];
}

/** 돌출무대 길(폭 3m)과 끝 원형(반경 3m)에 걸리는 플로어 좌석 → 그 배치에선 없는 자리 */
export function hiddenSeats(v: VenueDef, seats: Seat[], layout: Layout): Set<number> {
  const out = new Set<number>();
  if (layout !== "thrust" || !v.stage) return out;
  const s = v.stage;
  const [fx, fz] = s.facing;
  seats.forEach((seat, i) => {
    if (!seat.flat) return;
    const dx = seat.eye[0] - s.center[0];
    const dz = seat.eye[2] - s.center[1];
    const along = dx * fx + dz * fz - s.d / 2;
    const across = Math.abs(dx * fz - dz * fx);
    const tip = s.thrustLen - 3;
    if ((along > -0.5 && along < s.thrustLen + 0.8 && across < 2.6) || Math.hypot(along - tip, across) < 4.2) out.add(i);
  });
  return out;
}

// ---------------- 시야 계산 ----------------
export type ViewClass = "good" | "slight" | "much" | "poor";
export const VIEW_CLASSES: ViewClass[] = ["good", "slight", "much", "poor"];
export interface ViewResult {
  pct: number; // 0~100 무대 위 사람이 보이는 정도
  cls: ViewClass;
  distance: number; // 눈 → 무대 위 사람 얼굴까지(m)
  sideDeg: number; // 무대 정면 기준 좌우 각도
  downDeg: number; // 내려다보는 각도(음수면 올려다봄)
  front: number; // 앞사람에게 가리는 정도 0~1
  side: boolean; // 무대 옆이라 무대 앞면·화면이 잘 안 보임
}

export function classOf(pct: number): ViewClass {
  return pct >= 85 ? "good" : pct >= 60 ? "slight" : pct >= 35 ? "much" : "poor";
}

/** 일어서면 눈높이가 0.3m 올라간다(앉은 눈 바닥+약 1.4m → 선 눈 약 1.7m) */
export const STAND_RAISE = 0.3;
export function eyeOf(seat: Seat, posture: Posture): V3 {
  return [seat.eye[0], seat.eye[1] + (posture === "stand" ? STAND_RAISE : 0), seat.eye[2]];
}

/**
 * 1) 앞사람 머리: 앞사람도 나와 같은 자세 → 앞줄 사람 머리 꼭대기 = 내 눈높이 - 한 줄 높이차 + 0.12m(눈~정수리).
 *    다 같이 서 있으면 좌석 엇갈림대로 서지 않아 머리가 시야를 조금 더 가린다.
 *    내 눈 → 그 머리 꼭대기 선이 무대 위치에서 지나는 높이 아래(무대 위 사람 1.75m 중)는 가림.
 *    좌석이 엇갈려 머리가 시야 폭 일부만 가린다고 보고 비율(앉음: 계단석 0.4·평지 0.55, 섬: 0.5·0.65)을 곱한다.
 * 2) 무대 옆: 끝무대를 60° 넘게 옆에서 보면 무대 앞면·대형 화면이 비스듬해져 1°마다 1.6%씩 줄인다(돌출무대는 100°부터).
 */
export function seatView(v: VenueDef, seat: Seat, layout: Layout, posture: Posture): ViewResult {
  const foot = focusOf(v, layout);
  const head: V3 = [foot[0], foot[1] + 1.6, foot[2]];
  const eye = eyeOf(seat, posture);
  const dx = eye[0] - head[0];
  const dz = eye[2] - head[2];
  const horiz = Math.hypot(dx, dz);
  const distance = Math.hypot(horiz, eye[1] - head[1]);
  const downDeg = (Math.atan2(eye[1] - head[1], horiz) * 180) / Math.PI;
  const [fx, fz] = v.stage?.facing ?? v.facing;
  const cosA = (dx * fx + dz * fz) / (horiz || 1);
  const sideDeg = (Math.acos(Math.max(-1, Math.min(1, cosA))) * 180) / Math.PI;

  let blocked = 0;
  if (seat.row > 1) {
    const headTop = eye[1] - seat.riser + 0.12;
    const yAtStage = eye[1] + ((headTop - eye[1]) / seat.pitch) * horiz;
    const bottom = foot[1];
    const top = foot[1] + 1.75;
    blocked = Math.max(0, Math.min(1, (Math.min(yAtStage, top) - bottom) / (top - bottom)));
  }
  const coverage = seat.flat ? (posture === "stand" ? 0.65 : 0.55) : posture === "stand" ? 0.5 : 0.4;
  let pct = (1 - blocked * coverage) * 100;
  const sideStart = layout === "thrust" && v.stage ? 100 : 60;
  const side = sideDeg > sideStart + 15;
  if (sideDeg > sideStart) pct = Math.min(pct, Math.max(5, 100 - (sideDeg - sideStart) * 1.6));
  pct = Math.round(pct);
  return { pct, cls: classOf(pct), distance: Math.round(distance), sideDeg: Math.round(sideDeg), downDeg: Math.round(downDeg), front: blocked * coverage, side };
}

/** 배치별 요약: 좌석 등급 분포와 잘 보이는 자리 비율 */
export function summarize(results: (ViewResult | null)[]) {
  const counts: Record<ViewClass, number> = { good: 0, slight: 0, much: 0, poor: 0 };
  let n = 0;
  for (const r of results) {
    if (!r) continue;
    counts[r.cls]++;
    n++;
  }
  return { counts, total: n, goodPct: n ? Math.round((counts.good / n) * 100) : 0 };
}
