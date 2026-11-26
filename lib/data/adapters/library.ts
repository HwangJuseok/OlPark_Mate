import { booksAdapter } from "../kcisaFactories";

/** 올림픽공원(지샘터) 도서정보 — api.kcisa.kr/openapi/service/rest/meta2018/getKSCD0820181
 * 출력 필드는 docs/datasets/library.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/library.json */
export const library = booksAdapter("library");
