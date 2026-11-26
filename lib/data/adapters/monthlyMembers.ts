import { membersAdapter } from "../kcisaFactories";

/** 스포츠센터 월회원 이용현황 — api.kcisa.kr/openapi/service/rest/meta12/getKSCD0802
 * 출력 필드는 docs/datasets/monthlyMembers.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/monthlyMembers.json */
export const monthlyMembers = membersAdapter("monthlyMembers");
