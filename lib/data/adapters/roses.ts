import { natureAdapter } from "../kcisaFactories";

/**
 * 올림픽공원 장미정보 — api.kcisa.kr/openapi/service/rest/meta13/getKSCD0801 (data.go.kr 15024888 '수목정보')
 * 실제 호출 확인: KCISA_KEY_ROSES 로 200(resultCode 0000). 응답 예: title "섬머레이디", description "꽃의 형태가 좋으며…",
 * collectionDb "올림픽공원 장미정보". (같은 키로 장미광장 KSCrose 는 401 → 별도 데이터셋 roseSquare)
 */
export const roses = natureAdapter("roses", "rose");
