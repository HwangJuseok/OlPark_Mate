import { createAdapter } from "../adapter";
import { fetchKcisaPage, type KcisaRecord } from "../kcisa";
import { datasetInfo } from "../registry";
import type { EventItem } from "../types";
import { inferVenue } from "../venues";

/**
 * 한국문화정보원 외_공연정보(통합) — api.kcisa.kr/openapi/API_CCA_144/request (KCISA_KEY_PERF)
 * 11개 기관 공동 제공 데이터(문화데이터광장 상세, 2026-12-01 사용자 확인). 이 앱은 한국체육산업개발(주) 연계분만 조회한다(D-083).
 *   요청 인자 keyword = 연계기관명(CNTC_INSTT_NM). keyword "한국체육산업개발(주)" 1페이지(1,000행)는 전부 한국체육산업개발(주) 항목이고,
 *   예전 방식(필터 없이 1~2페이지 2,000행을 받아 걸러 냄)의 77건·다가오는 공연 21건을 모두 포함한다(2026-12-01 실측).
 *   keyword 2페이지는 2013~2018년 항목뿐(다가오는 공연 0건) → 1페이지만 받는다. totalCount 는 keyword 와 관계없이 전체(59,124)로 온다.
 *   TITLE 공연명 / SPATIAL_COVERAGE 장소("KSPO DOME", "올림픽홀", "티켓링크 라이브 아레나(핸드볼경기장)", "우리금융아트홀", "뮤즈라이브")
 *   PERIOD "YYYYMMDD YYYYMMDD"(시작 끝) / DURATION "120분" / AUDIENCE "8세 이상" / CONTACT_POINT 문의처 / URL 올림픽공원 공연 상세 / LOCAL_ID "B0445187"
 *   비어 있음(한국체육산업개발 32건 기준): DESCRIPTION·IMAGE_OBJECT·CHARGE·EVENT_PERIOD·GENRE
 *   JSON 응답은 일부 필드가 비므로 XML 로 받는다. 호출 제한 5초당 1회(이제 1회 호출).
 *   응답 3.3MB, 2.0~24.3초(실측 6회, 처음 호출 2회만 18·24초) → 저장본을 먼저 보여 주는 배경 갱신·30초 타임아웃은 그대로 둔다.
 *   keyword 1페이지에는 2010년부터의 기록(주간행사 계획 글 포함)이 섞여 온다. 2024-11 까지의 올림픽공원 공연은 '올림픽공원 공연정보'(KSCperf, 마지막 2024-11-01)가
 *   맡으므로 여기서는 종료일이 PERF_FROM 이후인 항목만 쓴다 → 1,000행 중 281건(예전 77건 전부 + 예전 방식이 놓친 2024-12 ~ 2026-11 공연 204건, 다가오는 공연은 같음).
 */
export const PERF_KEYWORD = "한국체육산업개발(주)";
export const PERF_FROM = "2024-12-01";
const ymd = (s?: string) => (s && /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : undefined);

export function normalizePerf(r: KcisaRecord): EventItem | null {
  // keyword 로 이미 거르지만, 원천이 인자를 무시하는 경우에 대비해 연계기관명을 한 번 더 확인한다
  if (!(r.CNTC_INSTT_NM ?? "").includes("한국체육산업개발")) return null;
  const title = (r.TITLE ?? "").trim();
  const [s, e] = (r.PERIOD ?? "").trim().split(/\s+/);
  const start = ymd(s);
  if (!title || !start) return null;
  if ((ymd(e) ?? start) < PERF_FROM) return null; // 2024-11 까지는 KSCperf 가 맡는다(위 설명)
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
  background: true, // 1회 호출이 2~18초(실측) → 저장본을 먼저 보여 주고 뒤에서 갱신
  fetchLive: async () => {
    const ep = datasetInfo("perf").endpoint!;
    return (await fetchKcisaPage("perf", ep, { numOfRows: 1000, pageNo: 1, keyword: PERF_KEYWORD, revalidate: 6 * 3600, timeoutMs: 30000, xml: true })).items;
  },
  normalize: (raw) => raw.map(normalizePerf).filter((x): x is EventItem => !!x),
});
