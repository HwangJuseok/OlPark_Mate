import { createAdapter } from "../adapter";
import { fetchKcisaPage, htmlToText, parsePeriod, type KcisaRecord } from "../kcisa";
import { datasetInfo } from "../registry";
import type { EventItem } from "../types";
import { inferVenue } from "../venues";

/**
 * 올림픽공원 공연정보 — api.kcisa.kr/openapi/service/rest/meta/KSCperf (KCISA_KEY_EVENTS)
 * 실제 호출 확인(2026-11-27): totalCount 2,502, 대부분 2010~2015년 공연 기록. 날짜 전용 필드 없음.
 *   title 공연명 / spatial 장소("올림픽홀", "뮤즈라이브", "체조경기장, 88잔디마당") / subjectKeyword 시설 분류
 *   temporalCoverage 시작 시각("19:30", 때로 "2015년 4월5일(일) 오후4시") / extent 러닝타임("60분", "4시간 30분")
 *   description HTML 본문(일정 문구 포함: "일정 : 2015 년 8 월 15 일")
 *   regDate 는 적재 시각(2025-01-02 일괄) → 공연일로 쓰지 않음
 * 정규화: 날짜는 temporalCoverage·본문에서 연도 포함 날짜만 추출(없으면 제외). '주간행사 계획' 등 운영 공지는 제외.
 */
function runtime(ext?: string) {
  if (!ext) return undefined;
  const h = Number(ext.match(/(\d+)\s*시간/)?.[1] ?? 0);
  const m = Number(ext.match(/(\d+)\s*분/)?.[1] ?? 0);
  return h * 60 + m || undefined;
}

export function normalizeKcisaEvent(r: KcisaRecord, i: number): EventItem | null {
  const title = (r.title ?? "").trim();
  if (!title || /주간행사|준비대관|행사 계획/.test(title)) return null;
  const text = `${r.temporalCoverage ?? ""} ${htmlToText(r.description).slice(0, 600)}`;
  const { start, end } = parsePeriod(text);
  if (!start) return null;
  const bySpatial = inferVenue(r.spatial) ?? inferVenue(r.subjectKeyword);
  const v = bySpatial ?? inferVenue(title);
  const time = (r.temporalCoverage ?? "").match(/(\d{1,2}:\d{2})/)?.[1];
  return { id: r.uci || `KSCperf-${i}-${start}`, title, venue: v?.id, venueInferred: !bySpatial && !!v, startDate: start, endDate: end, startTime: time, runtimeMin: runtime(r.extent), lang: "ko" };
}

export const events = createAdapter<KcisaRecord[], EventItem>({
  key: "events",
  ttl: 86400, // 하루. 2024-11 이후 갱신이 없고 1000행×최대 5페이지를 받아 1시간으로 줄이면 호출 제한(429) 위험만 는다(D-073)
  fetchLive: async () => {
    const ep = datasetInfo("events").endpoint!;
    const first = await fetchKcisaPage("events", ep, { numOfRows: 1000, pageNo: 1, revalidate: 86400, timeoutMs: 20000 });
    const all = [...first.items];
    for (let p = 2; all.length < first.totalCount && p <= 5; p++) all.push(...(await fetchKcisaPage("events", ep, { numOfRows: 1000, pageNo: p, revalidate: 86400, timeoutMs: 20000 })).items);
    return all;
  },
  normalize: (raw) => raw.map(normalizeKcisaEvent).filter((x): x is EventItem => !!x),
});
