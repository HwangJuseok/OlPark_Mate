import { boardAdapter } from "../kcisaFactories";

/** 공지사항 — api.kcisa.kr/openapi/service/rest/meta/KSCnoti
 * 출력 필드는 docs/datasets/notices.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/notices.json */
export const notices = boardAdapter("notices", "공지사항");
