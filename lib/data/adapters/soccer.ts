import { boardAdapter } from "../kcisaFactories";

/** 올팍축구장 정보 — api.kcisa.kr/openapi/service/rest/meta/KSCsocc
 * 출력 필드는 docs/datasets/soccer.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/soccer.json */
export const soccer = boardAdapter("soccer", "올팍축구장");
