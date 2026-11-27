import { createAdapter } from "../adapter";
import { fetchKcisaPage, type KcisaRecord } from "../kcisa";
import { datasetInfo } from "../registry";
import type { EventItem } from "../types";
import { inferVenue } from "../venues";

/**
 * 공연정보 통합 — api.kcisa.kr/openapi/API_CCA_144/request (KCISA_KEY_PERF)
 * 실제 호출 확인(2026-11-27): totalCount 59,081, 여러 기관(예술의전당·국립중앙극장 등) 공연을 모은 통합 API.
 *   CNTC_INSTT_NM "한국체육산업개발(주)" 항목만 쓴다(올림픽공원 공연). 등록순 정렬이라 미래 공연 23건 중 22건이 1페이지, 1건이 2페이지에 있었다.
 *   TITLE 공연명 / SPATIAL_COVERAGE 장소("KSPO DOME", "올림픽홀", "티켓링크 라이브 아레나(핸드볼경기장)", "우리금융아트홀", "뮤즈라이브")
 *   PERIOD "YYYYMMDD YYYYMMDD"(시작 끝) / DURATION "120분" / AUDIENCE "8세 이상" / CONTACT_POINT 문의처 / URL 올림픽공원 공연 상세 / LOCAL_ID "B0445187"
 *   비어 있음(한국체육산업개발 32건 기준): DESCRIPTION·IMAGE_OBJECT·CHARGE·EVENT_PERIOD·GENRE
 *   JSON 응답은 일부 필드가 비므로 XML 로 받는다. 호출 제한 5초당 1회 → 페이지 사이 5.5초 대기.
 */
const PAGES = 2;
const ymd = (s?: string) => (s && /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : undefined);

export function normalizePerf(r: KcisaRecord): EventItem | null {
  if (!(r.CNTC_INSTT_NM ?? "").includes("한국체육산업개발")) return null;
  const title = (r.TITLE ?? "").trim();
  const [s, e] = (r.PERIOD ?? "").trim().split(/\s+/);
  const start = ymd(s);
  if (!title || !start) return null;
  const bySpatial = inferVenue(r.SPATIAL_COVERAGE);
  const v = bySpatial ?? inferVenue(title);
  const min = Number((r.DURATION ?? "").match(/(\d+)\s*분/)?.[1]) || undefined;
  return {
    id: r.LOCAL_ID || `perf-${start}-${title.slice(0, 12)}`,
    title,
    venue: v?.id,
    venueInferred: !bySpatial && !!v,
    startDate: start,
    endDate: ymd(e) ?? start,
    runtimeMin: min,
    url: r.URL || undefined,
    lang: "ko",
  };
}

export const perf = createAdapter<KcisaRecord[], EventItem>({
  key: "perf",
  ttl: 6 * 3600,
  background: true, // 2페이지 호출에 약 30초(실측) → 저장본을 먼저 보여 주고 뒤에서 갱신
  fetchLive: async () => {
    const ep = datasetInfo("perf").endpoint!;
    const all: KcisaRecord[] = [];
    for (let p = 1; p <= PAGES; p++) {
      if (p > 1) await new Promise((r) => setTimeout(r, 5500));
      all.push(...(await fetchKcisaPage("perf", ep, { numOfRows: 1000, pageNo: p, revalidate: 6 * 3600, timeoutMs: 30000, xml: true })).items);
    }
    return all;
  },
  normalize: (raw) => raw.map(normalizePerf).filter((x): x is EventItem => !!x),
});
