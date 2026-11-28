import { createAdapter } from "../adapter";

/**
 * 올림픽공원 입출차 정보 — data.go.kr 15138735 (odcloud, DATA_GO_KR_KEY)
 * 실제 응답: 입차일, 입차일시("2024-07-01 19:45"), 출차일시 — totalCount 215,528 (2024-07-01~31, 출차일시 누락 0, 24시간 초과 310건)
 * 수집: scripts/fetch-inout.ts → data/raw/inout.csv(git 제외) → scripts/build-exit-model.ts 가 일별 요약을 data/processed/inout.json 에 기록.
 * 2025년 전체구역(수집 원본 2,411,225건)은 별도 데이터셋 inout2025 (KCISA API_CPM_008, KCISA_KEY_INOUT2025).
 * data/processed/inout.json 은 build-exit-model 이 "학습에 쓴 파일"의 일별 요약으로 덮어쓴다 → 2025 파일이 있으면 2025 일별 요약(잘린 날 제외).
 */
export interface InoutDay {
  date: string;
  entries: number;
  exits: number;
  missingExit: number;
  peakExitHour?: number;
}

export const inout = createAdapter<never, InoutDay>({ key: "inout", ttl: 86400 });
