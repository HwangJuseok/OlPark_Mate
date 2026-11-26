import { boardAdapter } from "../kcisaFactories";

/** 포토 갤러리 — api.kcisa.kr/openapi/service/rest/meta/KSCphot
 * 출력 필드는 docs/datasets/photoGallery.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/photoGallery.json */
export const photoGallery = boardAdapter("photoGallery", "포토갤러리");
