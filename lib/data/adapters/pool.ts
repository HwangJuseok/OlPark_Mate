import { boardAdapter } from "../kcisaFactories";

/** 올림픽수영장 정보 — api.kcisa.kr/openapi/service/rest/meta/KSCswno
 * 출력 필드는 docs/datasets/pool.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/pool.json */
export const pool = boardAdapter("pool", "올림픽수영장");
