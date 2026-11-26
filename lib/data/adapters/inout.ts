import { createAdapter } from "../adapter";
import { type KcisaRecord } from "../kcisa";

/**
 * 입출차정보(전체구역, 2025, 약 240만 건) — api.kcisa.kr/openapi/API_CPM_008/request
 * 출력 필드(확인): TITLE, URL, LOCAL_ID, ISSUED_DATE, DESCRIPTION, SUB_DESCRIPTION, COLLECTED_DATE, REG_DT
 * data.go.kr 설명상 구성: 입차일시, 출차일시, 입차일, 주차구역 (장기주차는 출차일시 누락 가능)
 * 런타임에서는 240만 건을 직접 쓰지 않고 오프라인 집계(data/processed/inout.json: 일별 요약)를 제공한다.
 */
export interface InoutDay {
  date: string;
  entries: number;
  exits: number;
  missingExit: number;
  peakExitHour?: number;
}

export const inout = createAdapter<KcisaRecord[], InoutDay>({
  key: "inout",
  ttl: 86400,
});
