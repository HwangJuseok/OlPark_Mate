import { boardAdapter } from "../kcisaFactories";

/** 올림픽공원 스포츠센터 정보 — api.kcisa.kr/openapi/service/rest/meta/KSCless
 * 출력 필드는 docs/datasets/sportsCenter.md (문화데이터광장 상세페이지에서 확인). 키 미설정 시 data/fixtures/sportsCenter.json */
/** 실측(2026-11-30): 50건 응답이 35.6MB(본문 HTML 에 이미지 내장)라 8.8~12초 → 12초 기본 타임아웃에 걸려 저장본으로 떨어지기도 했다(D-077).
 * 배경 갱신(저장본 먼저)이므로 타임아웃을 30초로 늘리고, 2MB 를 넘어 Next 데이터 캐시에 들어가지 못하는 응답은 no-store 로 둔다(캐시 실패 경고에 URL 이 남지 않게) */
export const sportsCenter = boardAdapter("sportsCenter", "올림픽스포츠센터", { timeoutMs: 30000, noStore: true });
