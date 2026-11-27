import { odcloudAdapter } from "../odcloudAdapter";
import type { CenterEvent } from "../types";

/**
 * data.go.kr 파일데이터 'sportsEvents' — 실시간: odcloud 자동변환 API(DATA_GO_KR_KEY, page/perPage/serviceKey)
 * 폴백: data/processed/sportsEvents.json (scripts/process-raw.ts, CSV 원본) → data/fixtures. 필드·검증 결과: docs/datasets/sportsEvents.md
 */
export const sportsEvents = odcloudAdapter<CenterEvent>("sportsEvents");
