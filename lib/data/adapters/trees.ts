import { natureAdapter } from "../kcisaFactories";

/** 올림픽공원 수목정보 — api.kcisa.kr/openapi/service/rest/meta13/getKSCD0801
 * 출력 필드는 docs/datasets/trees.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/trees.json */
export const trees = natureAdapter("trees", "tree");
