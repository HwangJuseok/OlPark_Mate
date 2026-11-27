import { createAdapter } from "../adapter";
import { fetchKcisaPage, type KcisaRecord } from "../kcisa";
import { datasetInfo } from "../registry";

/**
 * 입출차정보(전체구역, 2025, 약 240만 건) — data.go.kr 15159093 = LINK → api.kcisa.kr/openapi/API_CPM_008/request
 * 키: KCISA_KEY_INOUT (없으면 KCISA_API_KEY). 2026-11-27 기준 .env 에 해당 키가 없어 미연결.
 * 출력 필드(문화데이터광장 명세): TITLE, URL, LOCAL_ID, ISSUED_DATE, DESCRIPTION, SUB_DESCRIPTION, COLLECTED_DATE, REG_DT
 * 런타임은 오프라인 집계(일별 요약)를 제공. live 는 연결 확인(1페이지)만 하고 항목은 파일·fixture 를 쓴다.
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
  fetchLive: async () => (await fetchKcisaPage("inout", datasetInfo("inout").endpoint!, { numOfRows: 1, revalidate: 86400 })).items,
  normalize: () => [],
});
