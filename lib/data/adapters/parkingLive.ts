import { createAdapter, fetchWithTimeout } from "../adapter";
import type { ParkingLive } from "../types";

/**
 * 실시간 주차현황 — 한국체육산업개발 홈페이지 pubData/64 에 게시된 공개 엔드포인트.
 * 확인된 스펙: 변수명 apiKey, 출력값 parking_sum(주차대수). 실제 응답 예: [{"parking_sum":1622}]
 * 범위: 동2문/남2문/북2문 주차구역 합계 (data.go.kr 15168686 설명)
 */
const ENDPOINT = "https://www.ksponco.or.kr/online/main/parkingorsApi.do";
// 공식 홈페이지에 공개 게시된 키. 기관이 키를 바꾸면 KSPO_PARKING_API_KEY 로 덮어쓴다.
const PUBLIC_KEY = "REDACTED";

type Raw = { parking_sum?: number | string }[];

export const parkingLive = createAdapter<Raw, ParkingLive>({
  key: "parkingLive",
  ttl: 60,
  fetchLive: async () => {
    const key = process.env.KSPO_PARKING_API_KEY || PUBLIC_KEY;
    const res = await fetchWithTimeout(`${ENDPOINT}?apiKey=${encodeURIComponent(key)}`, { revalidate: 60, timeoutMs: 6000 });
    return (await res.json()) as Raw;
  },
  normalize: (raw) =>
    (Array.isArray(raw) ? raw : [])
      .map((r) => Number(r.parking_sum))
      .filter((n) => Number.isFinite(n))
      .map((total) => ({ total, scope: "동2·남2·북2 주차구역" })),
});
