import { boardAdapter } from "../kcisaFactories";

/** 일산올림픽스포츠센터 정보 — api.kcisa.kr/openapi/service/rest/meta/KSCilsa
 * 출력 필드는 docs/datasets/ilsan.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/ilsan.json */
export const ilsan = boardAdapter("ilsan", "일산올림픽스포츠센터");
