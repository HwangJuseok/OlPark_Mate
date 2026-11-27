import { odcloudAdapter } from "../odcloudAdapter";
import type { LawnArea } from "../types";

/**
 * data.go.kr 파일데이터 'lawn' — 실시간: odcloud 자동변환 API(DATA_GO_KR_KEY, page/perPage/serviceKey)
 * 폴백: data/processed/lawn.json (scripts/process-raw.ts, CSV 원본) → data/fixtures. 필드·검증 결과: docs/datasets/lawn.md
 */
export const lawn = odcloudAdapter<LawnArea>("lawn");
