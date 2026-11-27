/**
 * KSPO DOME 좌석 배치(화면용)와 무대 — 1인칭 좌석 시야(SeatViewer)·좌석 배치도(SeatMap)가 함께 쓴다. 단위 m, 3D 모델 좌표.
 *
 * 근거: public/models/kspodome.glb 꼭짓점 분석(scripts/venue-glb-colors.ts, 2026-11-28)
 *   - 경기장 중심 (106.0, -72.3), 바닥 높이 약 0m, 바닥 가장자리 반경 약 24m(8방향 일정)
 *   - 1층 좌석 반경 24~45m(높이 0.5~5.5m), 2층 좌석 반경 46~65m(높이 5.5~12.6m)
 * 무대: 모델에 없어 콘서트에서 흔한 '엔드 스테이지'(바닥 한쪽 끝, -z 방향)를 가정하고 3D 로 세운다.
 * 구역 이름은 화면용 구분이다(실제 티켓의 구역 번호와 다를 수 있음). 좌석 높이는 3D 모델에서 그 자리 바닥을 찾아 쓴다.
 */
export const ARENA = { cx: 106.0, cz: -72.3, floorR: 24 };

/** 무대(가정): 바닥 끝 -z 쪽. 앞면 z=-86, 뒷면 z=-95, 폭 26m, 단 높이 1.6m */
export const STAGE = {
  x0: ARENA.cx - 13,
  x1: ARENA.cx + 13,
  zFront: ARENA.cz - 13.7,
  zBack: ARENA.cz - 22.7,
  height: 1.6,
  /** 가수가 서는 자리(단 앞쪽 가운데) */
  performer: [ARENA.cx, 1.6, ARENA.cz - 16.2] as [number, number, number],
  /** 뒤쪽 대형 LED 화면: 폭 22m, 높이 10m(바닥에서 4~14m) */
  screen: { w: 22, h: 10, bottom: 4 },
};

export type Tier = "floor" | "lower" | "upper";
export type Row = "front" | "mid" | "back";

export interface Section {
  id: string; // 예: lower-5, upper-12, floor-B2
  tier: Tier;
  label: string; // 화면 표시용 짧은 이름(1층 5구역 / 플로어 B2)
  /** 원형 구역: 방위각 범위(도). 0 = 무대 맞은편(+z), +90 = +x 쪽, ±180 = 무대 쪽 */
  a0?: number;
  a1?: number;
  /** 플로어 블록: 모델 좌표 사각형 */
  rect?: { x0: number; x1: number; z0: number; z1: number };
}

const RING = {
  lower: { r0: 24, r1: 45, rows: { front: 27, mid: 34, back: 41 } },
  upper: { r0: 46, r1: 60, rows: { front: 47, mid: 53, back: 58 } }, // 2층 좌석은 반경 58m 까지(모델 확인)
};
const LOWER_N = 10;
const UPPER_N = 12;
const LOWER_SPAN = 140; // 무대 뒤·옆(±140° 밖)은 보통 판매하지 않으므로 제외
const UPPER_SPAN = 150;

function ringSections(
  tier: "lower" | "upper",
  n: number,
  span: number,
  name: string,
): Section[] {
  const step = (2 * span) / n;
  return Array.from({ length: n }, (_, i) => ({
    id: `${tier}-${i + 1}`,
    tier,
    label: `${name} ${i + 1}구역`,
    a0: -span + i * step,
    a1: -span + (i + 1) * step,
  }));
}

/** 플로어: 무대 앞(z -84 ~ -54)을 3열(A·B·C) × 3줄(1·2·3)로 */
function floorSections(): Section[] {
  const out: Section[] = [];
  const xs = [ARENA.cx - 14, ARENA.cx - 4.7, ARENA.cx + 4.7, ARENA.cx + 14];
  const zs = [
    STAGE.zFront + 2,
    STAGE.zFront + 12,
    STAGE.zFront + 22,
    STAGE.zFront + 32,
  ];
  ["A", "B", "C"].forEach((c, ci) =>
    [1, 2, 3].forEach((r, ri) =>
      out.push({
        id: `floor-${c}${r}`,
        tier: "floor",
        label: `플로어 ${c}${r}`,
        rect: { x0: xs[ci], x1: xs[ci + 1], z0: zs[ri], z1: zs[ri + 1] },
      }),
    ),
  );
  return out;
}

export const SECTIONS: Section[] = [
  ...floorSections(),
  ...ringSections("lower", LOWER_N, LOWER_SPAN, "1층"),
  ...ringSections("upper", UPPER_N, UPPER_SPAN, "2층"),
];

/** 구역·열 → 좌석의 수평 위치(x, z). 높이는 3D 모델에서 그 자리 바닥을 찾아 정한다 */
export function seatXZ(s: Section, row: Row): [number, number] {
  if (s.rect) return [(s.rect.x0 + s.rect.x1) / 2, (s.rect.z0 + s.rect.z1) / 2];
  const a = (((s.a0! + s.a1!) / 2) * Math.PI) / 180;
  const r = RING[s.tier as "lower" | "upper"].rows[row];
  return [ARENA.cx + r * Math.sin(a), ARENA.cz + r * Math.cos(a)];
}

export const RING_RADII = RING;

/**
 * 반경별 의자 높이(중앙값, m) — 모델의 좌석 꼭짓점에서 2m 구간별로 잼(scripts/venue-glb-colors.ts --profile).
 * 이 모델의 객석은 계단 바닥면 없이 의자만 있어, 아래로 광선을 쏘면 경기장 바닥에 닿는다 → 높이표를 쓴다.
 */
const PROFILE: Record<"lower" | "upper", [number, number][]> = {
  lower: [
    [22, 0.8],
    [24, 1.0],
    [26, 1.4],
    [28, 1.8],
    [30, 2.4],
    [32, 2.7],
    [34, 3.3],
    [36, 3.8],
    [38, 4.2],
    [40, 4.7],
    [42, 5.0],
  ],
  upper: [
    [46, 6.6],
    [48, 6.6],
    [52, 8.9],
    [54, 8.9],
    [56, 11.2],
    [58, 11.9],
  ],
};
const lerp = (tbl: [number, number][], r: number) => {
  if (r <= tbl[0][0]) return tbl[0][1];
  for (let i = 1; i < tbl.length; i++)
    if (r <= tbl[i][0]) {
      const [r0, y0] = tbl[i - 1];
      const [r1, y1] = tbl[i];
      return y0 + ((y1 - y0) * (r - r0)) / (r1 - r0);
    }
  return tbl[tbl.length - 1][1];
};

/** 앉은 눈높이(m): 플로어는 바닥+1.2, 1·2층은 그 반경의 의자 높이+0.8 */
export function seatEyeY(s: Section, row: Row): number {
  if (s.tier === "floor") return 1.2;
  const [x, z] = seatXZ(s, row);
  return lerp(PROFILE[s.tier], Math.hypot(x - ARENA.cx, z - ARENA.cz)) + 0.8;
}
