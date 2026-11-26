import { eduCoursesAdapter } from "../kcisaFactories";

/** 올림픽공원 교육강좌정보 — api.kcisa.kr/openapi/service/rest/meta15/getKSCD0920
 * 출력 필드는 docs/datasets/courses.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/courses.json */
export const courses = eduCoursesAdapter("courses");
