/**
 * API 키 조회 규칙 (키 값은 로그·응답·문서에 절대 노출하지 않는다)
 *  - 문화데이터광장(KCISA): API마다 따로 발급 → KCISA_KEY_<데이터key 대문자>, 없으면 공통 KCISA_API_KEY
 *  - data.go.kr(odcloud·기상청): DATA_GO_KR_KEY 하나
 *  - 실시간 주차: KSPONCO_PARKING_API_KEY
 */
export function kcisaEnvName(datasetKey: string) {
  return `KCISA_KEY_${datasetKey.toUpperCase()}`;
}

export function kcisaKey(datasetKey: string): string | undefined {
  return process.env[kcisaEnvName(datasetKey)] || process.env.KCISA_API_KEY || undefined;
}

export function kcisaKeySource(datasetKey: string): "dataset" | "common" | "none" {
  if (process.env[kcisaEnvName(datasetKey)]) return "dataset";
  if (process.env.KCISA_API_KEY) return "common";
  return "none";
}

export const dataGoKrKey = () => process.env.DATA_GO_KR_KEY || undefined;
export const parkingKey = () => process.env.KSPONCO_PARKING_API_KEY || undefined;

/** data.go.kr 키는 Encoding/Decoding 두 형태로 발급된다. 이미 인코딩(%)된 값이면 그대로, 아니면 인코딩 */
export function encodeKey(k: string) {
  return k.includes("%") ? k : encodeURIComponent(k);
}

/** 외부 API 오류 분류 — DATA_STATUS·품질 리포트에서 그대로 쓴다 */
export type ApiErrorKind = "no-key" | "key-error" | "no-response" | "maintenance" | "rate-limit" | "bad-response";
export class ApiError extends Error {
  constructor(
    public kind: ApiErrorKind,
    message: string
  ) {
    super(message);
  }
}
