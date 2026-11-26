import { createAdapter } from "../adapter";
import { fetchKcisa, parsePeriod, type KcisaRecord } from "../kcisa";
import { datasetInfo } from "../registry";
import type { RentalItem } from "../types";
import { inferVenue } from "../venues";

/**
 * 올림픽공원 대관정보 — api.kcisa.kr/openapi/service/rest/meta12/getKSCD0803
 * 출력 필드(확인): title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent,
 *   description, spatial, temporalCoverage, person, language, sourceTitle, referenceIdentifier, rights, copyrightOthers, url, contributor
 */
export const rentals = createAdapter<KcisaRecord[], RentalItem>({
  key: "rentals",
  ttl: 3600,
  fetchLive: () => fetchKcisa(datasetInfo("rentals").endpoint!, { numOfRows: 800 }),
  normalize: (raw) =>
    raw
      .map((r, i): RentalItem | null => {
        const { start, end } = parsePeriod(r.temporalCoverage ?? r.regDate);
        if (!r.title || !start) return null;
        return { id: r.url || `rental-${i}`, title: r.title.trim(), venue: (inferVenue(r.spatial) ?? inferVenue(r.title))?.id, startDate: start, endDate: end };
      })
      .filter((x): x is RentalItem => !!x),
});
