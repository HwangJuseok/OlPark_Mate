import { boardAdapter } from "../kcisaFactories";

/** 올팍소식 — api.kcisa.kr/openapi/service/rest/meta/KSCopno
 * 출력 필드는 docs/datasets/news.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/news.json */
export const news = boardAdapter("news", "올팍소식");
