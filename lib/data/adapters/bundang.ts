import { boardAdapter } from "../kcisaFactories";

/** 분당올림픽스포츠센터 정보 — api.kcisa.kr/openapi/service/rest/meta/KSCbuno
 * 출력 필드는 docs/datasets/bundang.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/bundang.json */
export const bundang = boardAdapter("bundang", "분당올림픽스포츠센터");
