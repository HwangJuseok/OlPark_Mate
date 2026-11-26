import { boardAdapter } from "../kcisaFactories";

/** 올림픽공원 스케이트장 정보 — api.kcisa.kr/openapi/service/rest/meta/KSCskat
 * 출력 필드는 docs/datasets/skating.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/skating.json */
export const skating = boardAdapter("skating", "스케이트장");
