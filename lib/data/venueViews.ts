/**
 * 좌석별 시야 프리셋 (공연장 3D 모델 좌표, 단위 m)
 *
 * KSPO DOME 모델(public/models/kspodome.glb) 분석 — scripts/venue-glb-colors.ts (2026-11-28):
 *   - 좌석 꼭짓점 색으로 구분: 1층 좌석(초록 15,91,55·노랑 170,149,6) 높이 0.5~5.5m · 중심에서 20~45m,
 *     2층 좌석(진회색 43,43,43) 높이 5.5~12.6m · 중심에서 40~65m
 *   - 경기장 중심 (106.0, -72.3): 좌석 범위 가운데. 바닥 가장자리가 8방향 모두 반경 약 24m 로 일정(원형) → 중심 확인
 *   - 바닥 높이 약 0m
 * 모델은 설계용이라 무대가 없다 → 콘서트에서 흔한 '엔드 스테이지'(바닥 한쪽 끝)를 가정: 중심에서 -z 방향 20m, 높이 3m.
 * 각 좌석 위치에서 무대를 바라보도록 model-viewer 의 camera-target=무대, camera-orbit=(무대→좌석 방향·거리)로 계산한다.
 */
export interface SeatView {
  id: string; // 메시지 키 event.seat.<id>
  /** 좌석(눈높이) 좌표 [x, y, z] */
  eye: [number, number, number];
}

export interface VenueViews {
  stage: [number, number, number];
  views: SeatView[];
}

const C = { x: 106.0, z: -72.3 };

export const VENUE_VIEWS: Record<string, VenueViews> = {
  kspodome: {
    stage: [C.x, 3, C.z - 20],
    views: [
      { id: "floor", eye: [C.x, 1.7, C.z - 2] }, // 플로어 앞쪽(무대에서 약 18m)
      { id: "lowerFront", eye: [C.x, 4.2, C.z + 32] }, // 1층 무대 정면(맞은편)
      { id: "lowerSide", eye: [C.x + 32, 4.2, C.z] }, // 1층 측면
      { id: "upperFront", eye: [C.x, 13, C.z + 57] }, // 2층 정면(가장 먼 곳)
      { id: "upperSide", eye: [C.x + 57, 13, C.z] }, // 2층 측면
      { id: "upperCorner", eye: [C.x + 37, 12.5, C.z - 37] }, // 2층 무대 옆(대각선)
    ],
  },
};

/** 무대→좌석 벡터를 model-viewer 구면 좌표(theta: +z 에서 +x 쪽 각도, phi: +y 에서 내려온 각도, radius)로 */
export function orbitFor(
  stage: [number, number, number],
  eye: [number, number, number],
) {
  const d = [eye[0] - stage[0], eye[1] - stage[1], eye[2] - stage[2]];
  const r = Math.hypot(d[0], d[1], d[2]);
  const phi = (Math.acos(d[1] / r) * 180) / Math.PI;
  const theta = (Math.atan2(d[0], d[2]) * 180) / Math.PI;
  return {
    orbit: `${theta.toFixed(1)}deg ${phi.toFixed(1)}deg ${r.toFixed(1)}m`,
    distance: Math.round(r),
  };
}
