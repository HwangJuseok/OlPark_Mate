import { createAdapter } from "../adapter";
import { fetchKcisa, parsePeriod, type KcisaRecord } from "../kcisa";
import { datasetInfo } from "../registry";
import type { EventItem } from "../types";
import { inferVenue } from "../venues";

/**
 * 올림픽공원 공연정보 — api.kcisa.kr/openapi/service/rest/meta/KSCperf
 * 출력 필드(문화데이터광장 확인): title, alternativeTitle, creator, regDate, collectionDb, subjectCategory,
 *   subjectKeyword, extent, description, spatial, temporalCoverage, person, language, sourceTitle, rights,
 *   copyrightOthers, uci, contributor
 * 매핑: spatial → 장소, temporalCoverage → 기간 (값 형식은 키 승인 후 검증 필요 → parsePeriod 로 관대하게 파싱)
 */
export function normalizeKcisaEvent(r: KcisaRecord, i: number): EventItem | null {
  const title = (r.title ?? "").trim();
  if (!title) return null;
  const { start, end } = parsePeriod(r.temporalCoverage ?? r.regDate);
  if (!start) return null;
  const bySpatial = inferVenue(r.spatial);
  const v = bySpatial ?? inferVenue(title);
  return {
    id: r.uci || `KSCperf-${i}`,
    title,
    venue: v?.id,
    venueInferred: !bySpatial && !!v,
    startDate: start,
    endDate: end,
    lang: "ko",
  };
}

export const events = createAdapter<KcisaRecord[], EventItem>({
  key: "events",
  ttl: 3600,
  fetchLive: () => fetchKcisa(datasetInfo("events").endpoint!, { numOfRows: 300 }),
  normalize: (raw) => raw.map(normalizeKcisaEvent).filter((x): x is EventItem => !!x),
});
