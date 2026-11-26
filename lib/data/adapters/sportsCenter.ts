import { boardAdapter } from "../kcisaFactories";

/** 올림픽공원 스포츠센터 정보 — api.kcisa.kr/openapi/service/rest/meta/KSCless
 * 출력 필드는 docs/datasets/sportsCenter.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/sportsCenter.json */
export const sportsCenter = boardAdapter("sportsCenter", "올림픽스포츠센터");
