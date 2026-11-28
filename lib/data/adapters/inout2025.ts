import { createAdapter } from "../adapter";
import { fetchKcisaPage, type KcisaRecord } from "../kcisa";
import { datasetInfo } from "../registry";

/**
 * 입출차정보(전체구역, 2025, 수집 원본 2,411,225건 / 학습 2,259,594건) — data.go.kr 15159093 = LINK → api.kcisa.kr/openapi/API_CPM_008/request
 * 키: KCISA_KEY_INOUT2025 (없으면 KCISA_API_KEY). 출력 필드(명세): TITLE, URL, LOCAL_ID, ISSUED_DATE, DESCRIPTION, SUB_DESCRIPTION, COLLECTED_DATE, REG_DT
 * live 는 연결 확인용(1페이지). 전량은 scripts/fetch-kcisa.ts → build-exit-model.ts.
 */
export const inout2025 = createAdapter<KcisaRecord[], { id: string }>({
  key: "inout2025",
  ttl: 86400,
  fetchLive: async () => (await fetchKcisaPage("inout2025", datasetInfo("inout2025").endpoint!, { numOfRows: 1, revalidate: 86400 })).items,
  normalize: (raw) => raw.map((r, i) => ({ id: r.LOCAL_ID ?? String(i) })),
});
