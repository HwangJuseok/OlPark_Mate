import { natureAdapter } from "../kcisaFactories";

/** 생태공원 갤러리 — api.kcisa.kr/openapi/service/rest/meta/KSCseng
 * 출력 필드는 docs/datasets/ecoGallery.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/ecoGallery.json */
export const ecoGallery = natureAdapter("ecoGallery", "eco");
