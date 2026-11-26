import { createAdapter } from "../adapter";
import { fetchKcisa, type KcisaRecord } from "../kcisa";
import { datasetInfo } from "../registry";
import type { OperationsMonth } from "../types";

/**
 * 올림픽공원 운영현황 — api.kcisa.kr/openapi/service/rest/meta12/getKSCD0801
 * 출력 필드(확인): title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent,
 *   description, spatialCoverage, temporal, person, language, sourceTitle, referenceIdentifier, rights, copyrightOthers, url, contributor
 * 입장객 수·주차 대수가 어느 필드에 어떤 형식으로 들어있는지는 미확인 → 숫자 패턴 파싱, 실패 시 fixture 폴백(품질 리포트에 기록)
 */
function num(re: RegExp, s: string) {
  const m = s.match(re);
  return m ? Number(m[1].replace(/,/g, "")) : undefined;
}

export const operations = createAdapter<KcisaRecord[], OperationsMonth>({
  key: "operations",
  ttl: 86400,
  fetchLive: () => fetchKcisa(datasetInfo("operations").endpoint!, { numOfRows: 600 }),
  normalize: (raw) =>
    raw
      .map((r): OperationsMonth | null => {
        const text = [r.title, r.description, r.extent, r.temporal].filter(Boolean).join(" ");
        const ym = text.match(/(20\d{2})\s*[년.\-/]\s*(\d{1,2})\s*월?/);
        if (!ym) return null;
        const visitors = num(/입장객[^\d]{0,10}([\d,]+)/, text);
        const cars = num(/(?:주차|차량)[^\d]{0,10}([\d,]+)/, text);
        if (visitors === undefined && cars === undefined) return null;
        return { year: +ym[1], month: +ym[2], site: /미사/.test(text) ? "미사경정공원" : "올림픽공원", visitors, cars };
      })
      .filter((x): x is OperationsMonth => !!x),
});
