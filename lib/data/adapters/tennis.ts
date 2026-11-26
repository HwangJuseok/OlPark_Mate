import { createAdapter, fetchWithTimeout } from "../adapter";
import type { TennisDay } from "../types";

/**
 * 테니스장 예약현황 — https://www.ksponco.or.kr/online/main/monthlyApi.do (한국체육산업개발 pubData/59·60)
 * 확인: 키 없이 호출 시 {"error":"잘못된 API 키"}. 요청 변수명·응답 필드는 공개 명세가 없음.
 * → 변수명은 같은 기관의 실시간 주차 API(apiKey)와 동일하다고 **가정**, 응답에서 날짜·코트·예약수를 관대하게 추출. 실패 시 fixture.
 */
type Raw = Record<string, unknown>[] | { error?: string };

export const tennis = createAdapter<Raw, TennisDay>({
  key: "tennis",
  ttl: 1800,
  fetchLive: async () => {
    const res = await fetchWithTimeout(`https://www.ksponco.or.kr/online/main/monthlyApi.do?apiKey=${encodeURIComponent(process.env.KSPO_TENNIS_API_KEY ?? "")}`, { revalidate: 1800 });
    return (await res.json()) as Raw;
  },
  normalize: (raw) => {
    if (!Array.isArray(raw)) throw new Error((raw as { error?: string }).error ?? "unexpected response");
    return raw
      .map((r) => {
        const vals = Object.entries(r);
        const date = vals.map(([, v]) => String(v)).find((v) => /^\d{4}-?\d{2}-?\d{2}/.test(v));
        const num = (re: RegExp) => Number(vals.find(([k]) => re.test(k))?.[1]);
        if (!date) return null;
        return { date: date.replace(/(\d{4})-?(\d{2})-?(\d{2}).*/, "$1-$2-$3"), court: String(vals.find(([k]) => /court|코트/i.test(k))?.[1] ?? "코트"), reserved: num(/resv|reserv|예약/i) || 0, total: num(/total|전체|면/i) || 0 };
      })
      .filter((x): x is TennisDay => !!x && x.total > 0);
  },
});
