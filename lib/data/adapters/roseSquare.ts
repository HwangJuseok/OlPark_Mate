import { natureAdapter } from "../kcisaFactories";

/** 올림픽공원 장미광장 — api.kcisa.kr/openapi/service/rest/meta/KSCrose
 * 출력 필드는 docs/datasets/roseSquare.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/roseSquare.json */
export const roseSquare = natureAdapter("roseSquare", "rose");
