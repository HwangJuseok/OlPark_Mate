import { createAdapter } from "../adapter";
import { fetchKcisa, parsePeriod, type KcisaRecord } from "../kcisa";
import { maskPII } from "../mask";
import { datasetInfo } from "../registry";
import type { LostItem } from "../types";

/**
 * 올림픽공원 및 미사경정공원 유실물 — api.kcisa.kr/openapi/service/rest/meta/KSClost
 * 출력 필드(확인): title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent,
 *   description, spatialCoverage, temporal, person, language, sourceTitle, rights, copyrightOthers, uci, contributor
 * data.go.kr 설명상 내용: 접수일자, 품명, 수량, 습득장소 → title=품명, spatialCoverage=습득장소 로 매핑(키 승인 후 검증)
 * 개인정보 마스킹 적용.
 */
export const lostItems = createAdapter<KcisaRecord[], LostItem>({
  key: "lostItems",
  ttl: 1800,
  fetchLive: () => fetchKcisa(datasetInfo("lostItems").endpoint!, { numOfRows: 500 }),
  normalize: (raw) =>
    raw
      .map((r, i): LostItem | null => {
        const date = parsePeriod(r.regDate ?? r.temporal).start;
        if (!r.title || !date) return null;
        const blob = [r.collectionDb, r.creator, r.spatialCoverage, r.description].join(" ");
        return {
          id: r.uci || `lost-${i}`,
          item: maskPII(r.title.trim())!,
          qty: maskPII(r.extent),
          place: maskPII(r.spatialCoverage),
          foundDate: date,
          park: /미사/.test(blob) ? "미사경정공원" : "올림픽공원",
          status: maskPII(r.subjectCategory),
        };
      })
      .filter((x): x is LostItem => !!x),
});
