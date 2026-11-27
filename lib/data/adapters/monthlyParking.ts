import { odcloudAdapter } from "../odcloudAdapter";
import type { MonthlyParkingRow } from "../fileNormalizers";

/**
 * data.go.kr 파일데이터 'monthlyParking' — 실시간: odcloud 자동변환 API(DATA_GO_KR_KEY, page/perPage/serviceKey)
 * 폴백: data/processed/monthlyParking.json (scripts/process-raw.ts, CSV 원본) → data/fixtures. 필드·검증 결과: docs/datasets/monthlyParking.md
 */
export const monthlyParking = odcloudAdapter<MonthlyParkingRow>("monthlyParking");
