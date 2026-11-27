import { createAdapter } from "../adapter";
import { fetchKcisaPage, type KcisaRecord } from "../kcisa";
import { ApiError } from "../keys";
import { datasetInfo } from "../registry";
import type { OperationsMonth } from "../types";

/**
 * 올림픽공원 운영현황 — api.kcisa.kr/openapi/service/rest/meta12/getKSCD0801 (KCISA_KEY_OPERATIONS)
 * 실제 호출 확인: totalCount 123,808. 레코드는 "올림픽공원 입장객 1월" 같은 **항목명만** 있고
 * (title=description=항목명, url=연차보고서 웹진 링크) 입장객 수·주차 대수 **수치 필드가 없음**.
 * → 숫자를 추출할 수 있는 레코드가 없으면 '수치 없음'으로 처리하고 fixture 폴백. 월별 주차 실측은 monthlyParking(data.go.kr) 사용.
 */
function num(re: RegExp, s: string) {
  const m = s.match(re);
  return m ? Number(m[1].replace(/,/g, "")) : undefined;
}

export const operations = createAdapter<KcisaRecord[], OperationsMonth>({
  key: "operations",
  ttl: 86400,
  fetchLive: async () => (await fetchKcisaPage("operations", datasetInfo("operations").endpoint!, { numOfRows: 200, revalidate: 86400, timeoutMs: 20000 })).items,
  normalize: (raw) => {
    const out = raw
      .map((r): OperationsMonth | null => {
        const text = [r.title, r.description, r.extent, r.temporal].filter(Boolean).join(" ");
        const ym = text.match(/(20\d{2})\s*[년.\-/]\s*(\d{1,2})\s*월?/);
        const visitors = num(/입장객[^\d]{0,10}([\d,]{3,})/, text);
        const cars = num(/(?:주차|차량)[^\d]{0,10}([\d,]{3,})/, text);
        if (!ym || (visitors === undefined && cars === undefined)) return null;
        return { year: +ym[1], month: +ym[2], site: /미사/.test(text) ? "미사경정공원" : "올림픽공원", visitors, cars };
      })
      .filter((x): x is OperationsMonth => !!x);
    if (!out.length && raw.length) throw new ApiError("bad-response", "응답에 수치 필드 없음(항목명만 제공)");
    return out;
  },
});
