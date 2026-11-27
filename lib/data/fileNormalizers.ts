/**
 * data.go.kr 파일데이터 정규화 — CSV 원본(scripts/process-raw.ts)과 자동변환 API(odcloud, 실시간 어댑터)가 공용으로 사용.
 * 두 경로 모두 '한글 원본 헤더'를 키로 갖는 행을 준다(odcloud 실제 응답에서 확인: FAQ·영문공연·강좌·월별주차·핫뉴스).
 * odcloud 는 숫자를 number 로, CSV 는 문자열로 주므로 모든 값을 문자열로 정리한 뒤 처리한다.
 */
import type { BoardPost, CenterEvent, CongestionLevel, CongestionRecord, CourseItem, EventItem, Facility, FaqItem, LawnArea, SportsItem, VenueContentFile } from "./types";
import { inferVenue } from "./venues";

export type Row = Record<string, unknown>;
export interface Normalized<T> {
  items: T[];
  issues: string[];
}

export const s = (v?: unknown) => (v === null || v === undefined ? "" : String(v)).replace(/\s+/g, " ").trim();
export const date = (v?: unknown) => {
  const m = s(v).match(/(\d{4})[-./]?(\d{2})[-./]?(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : undefined;
};
export const int = (v?: unknown) => {
  const n = Number(s(v).replace(/[^\d.-]/g, ""));
  return s(v) && Number.isFinite(n) ? n : undefined;
};

/* 주차장 혼잡도: 일련번호,주차장아이디,주차구역,혼잡도,등록일,등록시간 */
export function normParkingCongestion(rows: Row[]): Normalized<CongestionRecord> {
  const LV: Record<string, CongestionLevel> = { 원활: "smooth", 혼잡: "busy", 만차: "full" };
  let suspicious = 0;
  const items: CongestionRecord[] = [];
  for (const r of rows) {
    const level = LV[s(r["혼잡도"])];
    const d = date(r["등록일"]);
    if (!level || !d) continue;
    const t = s(r["등록시간"]);
    const [hh, mm, ss] = t.split(":");
    if (mm === d.slice(5, 7) && ss === d.slice(8, 10)) suspicious++;
    items.push({ id: s(r["일련번호"]), lotId: s(r["주차장아이디"]), zone: s(r["주차구역"]), level, levelKo: s(r["혼잡도"]), date: d, hour: hh ? Number(hh) : null, rawTime: t });
  }
  const zoneIds: Record<string, Set<string>> = {};
  for (const it of items) (zoneIds[it.zone] ??= new Set()).add(it.lotId);
  const dup = Object.entries(zoneIds).filter(([, v]) => v.size > 1).map(([k, v]) => `${k}(${[...v].join(",")})`);
  return { items, issues: [`등록시간 분:초가 등록일 월:일과 동일한 레코드 ${suspicious}/${items.length}건 → 시(hour)만 사용`, ...(dup.length ? [`동일 주차구역에 주차장아이디가 여러 개: ${dup.join(", ")}`] : [])] };
}

/* 영문 공연정보: 일련번호,공연제목,조회수,상세주소,공연이미지,공연일자 */
export function normEventsEn(rows: Row[]): Normalized<EventItem> {
  const items = rows
    .map((r): EventItem | null => {
      const d = date(r["공연일자"]);
      if (!d || !s(r["공연제목"])) return null;
      const v = inferVenue(s(r["공연제목"]));
      return { id: s(r["일련번호"]), title: s(r["공연제목"]).replace(/[＂"]/g, '"'), venue: v?.id, venueInferred: !!v, startDate: d, url: s(r["상세주소"]) || undefined, imageUrl: s(r["공연이미지"]) || undefined, lang: "en", hits: int(r["조회수"]) };
    })
    .filter((x): x is EventItem => !!x)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const noVenue = items.filter((i) => !i.venue).length;
  return { items, issues: [`공연장 컬럼 없음 → 제목 키워드로 추정, 추정 불가 ${noVenue}건`, "공연일자는 시작일 1개만 제공(종료일·시작시각 없음), 게시일로 의심되는 사례 있음"] };
}

/* FAQ: 순번,일련번호,카테고리,제목,내용,등록일 */
export function normFaq(rows: Row[]): Normalized<FaqItem> {
  const items = rows.map((r) => ({ id: s(r["일련번호"]), category: s(r["카테고리"]), question: s(r["제목"]), answer: s(r["내용"]), date: date(r["등록일"]) }));
  const lead = rows.filter((r) => String(r["카테고리"] ?? "") !== s(r["카테고리"])).length;
  return { items, issues: [lead ? `카테고리 앞뒤 공백 ${lead}건` : "", "문장부호(마침표·물음표)가 제거된 상태로 제공"].filter(Boolean) };
}

/* 잔디시설: 순서,장소,개방시간,개방내용,링크 */
export function normLawn(rows: Row[]): Normalized<LawnArea> {
  const seen = new Set<string>();
  const dups: string[] = [];
  const items: LawnArea[] = [];
  for (const r of rows) {
    const place = s(r["장소"]);
    if (seen.has(place)) {
      dups.push(place);
      continue;
    }
    seen.add(place);
    const info = s(r["개방내용"]);
    const m = info.match(/(\d{2}-\d{2})\s*~\s*(?:익년)?(\d{2}-\d{2})/);
    items.push({ id: s(r["순서"]), place, openInfo: info, openFrom: m?.[1], openTo: m?.[2], closed: /출입금지|통제/.test(s(r["개방시간"]) + place), url: s(r["링크"]) || undefined });
  }
  return { items, issues: [dups.length ? `장소 중복: ${dups.join(", ")}` : "", "'개방시간' 컬럼에 시간 대신 '개방시간' 문자열이 들어 있음"].filter(Boolean) };
}

/* 스케이트장 이벤트: 순번,스케이트장이벤트일련번호,제목,이벤트시작일자,이벤트종료일자,마감구분,파일경로,등록일자 */
export function normSkatingEvents(rows: Row[]): Normalized<CenterEvent> {
  return { items: rows.map((r) => ({ id: s(r["스케이트장이벤트일련번호"]), center: "올림픽공원 스케이트장", title: s(r["제목"]), start: date(r["이벤트시작일자"]), end: date(r["이벤트종료일자"]), imageUrl: s(r["파일경로"]) || undefined, date: date(r["등록일자"]) })), issues: ["2012~2015년 데이터(1회성)"] };
}

/* 스포츠센터 이벤트: 일련번호,이벤트 일련번호,스포츠센터,제목,홈페이지링크,시작일,종료일,첨부링크,등록일 */
export function normSportsEvents(rows: Row[]): Normalized<CenterEvent> {
  const items = rows.map((r) => ({ id: s(r["이벤트 일련번호"]) || s(r["일련번호"]), center: s(r["스포츠센터"]), title: s(r["제목"]), start: date(r["시작일"]), end: date(r["종료일"]), url: s(r["홈페이지링크"]) || undefined, imageUrl: s(r["첨부링크"]) || undefined, date: date(r["등록일"]) }));
  return { items, issues: [`시작일 공란 ${items.filter((i) => !i.start).length}건`] };
}

/* 강좌정보 4종 (센터별 헤더 상이) */
const split = (v?: unknown) => {
  const [a, b] = s(v).split("~");
  return { start: date(a), end: b ? (s(b).startsWith("9999") ? "9999-12-31" : date(b)) : undefined };
};
const endOf = (v: unknown) => (s(v).startsWith("9999") ? "9999-12-31" : date(v));
const COURSE_MAP: Record<string, { center: string; map: (r: Row) => Omit<CourseItem, "center" | "ongoing">; issues: string[] }> = {
  poolCourses: { center: "올림픽수영장", map: (r) => ({ id: `${s(r["강좌번호"])}-${s(r["강좌서브번호"])}`, sport: s(r["강좌코드명"]), name: s(r["강좌명"]), time: s(r["시작종료시간"]), days: s(r["요일"]), target: s(r["강습반"]) || undefined, capacity: int(r["정원"]), fee: int(r["강좌금액"]), ...split(r["시작종료일자"]) }), issues: [] },
  sportsCourses: { center: "올림픽스포츠센터", map: (r) => ({ id: `${s(r["강좌일련번호"])}-${s(r["강좌서브일련번호"])}`, sport: s(r["종목"]), name: s(r["강좌명"]), time: s(r["수강시간"]), days: s(r["수강요일"]), target: s(r["수강대상"]) || undefined, capacity: int(r["정원"]), fee: int(r["수강금액"]), start: date(r["수강시작일"]), end: endOf(r["수강종료일"]) }), issues: ["수강대상 공란 다수"] },
  bundangCourses: { center: "분당올림픽스포츠센터", map: (r) => ({ id: `${s(r["강좌번호"])}-${s(r["일련번호"])}`, sport: s(r["종목"]), name: s(r["강좌명"]).replace(/★+/g, "").trim(), time: s(r["시작종료시간"]), days: s(r["요일"]), target: s(r["강습반"]) || undefined, capacity: int(r["정원"]), fee: int(r["금액"]), start: date(r["시작일"]), end: endOf(r["종료일"]) }), issues: ["강좌명에 장식 문자(★) 포함", "금액 공란 존재"] },
  ilsanCourses: { center: "일산올림픽스포츠센터", map: (r) => ({ id: `${s(r["강좌번호"])}-${s(r["강좌서브번호"])}`, sport: s(r["강좌코드명"]), name: s(r["강좌명"]), time: s(r["시작종료시간"]), days: s(r["요일"]), target: s(r["강습반"]) || undefined, capacity: int(r["정원"]), fee: int(r["강좌금액"]), ...split(r["시작종료일자"]) }), issues: ["시작월이 시작종료일자와 불일치하는 행 존재"] },
};
export function normCourses(key: keyof typeof COURSE_MAP | string, rows: Row[]): Normalized<CourseItem> {
  const c = COURSE_MAP[key];
  const all = rows.map((r) => {
    const x = c.map(r);
    return { ...x, center: c.center, ongoing: (x.end ?? "").startsWith("9999") };
  });
  const cur = all.filter((i) => i.ongoing);
  return { items: cur.length ? cur : all.slice(0, 500), issues: [...c.issues, `전체 ${all.length}행 중 종료일 9999-12-31(현재 운영) ${cur.length}행만 사용`] };
}

/* 월별주차현황: 연도,월,주차대수,주차장소 (odcloud 실제 응답 확인, 예: {"연도":2023,"월":"01월","주차대수":55937,"주차장소":"올림픽공원"}) */
export interface MonthlyParkingRow {
  year: number;
  month: number;
  place: string;
  cars: number;
}
export function normMonthlyParking(rows: Row[]): Normalized<MonthlyParkingRow> {
  const items = rows
    .map((r) => ({ year: int(r["연도"]) ?? 0, month: int(r["월"]) ?? 0, place: s(r["주차장소"]), cars: int(r["주차대수"]) ?? 0 }))
    .filter((x) => x.year && x.month)
    .sort((a, b) => a.year - b.year || a.month - b.month);
  return { items, issues: ["월 값이 '01월' 형식 문자열"] };
}

/* 핫뉴스: 등록일,순번,시작일,제목,종료일,파일위치,핫뉴스번호,홈페이지 주소 */
export function normHotNews(rows: Row[]): Normalized<BoardPost & { start?: string; end?: string }> {
  const items = rows
    .map((r) => ({ id: s(r["핫뉴스번호"]) || s(r["순번"]), title: s(r["제목"]), date: date(r["등록일"]), start: date(r["시작일"]), end: date(r["종료일"]), url: s(r["홈페이지 주소"]) || undefined, imageUrl: s(r["파일위치"]) || undefined, category: "핫뉴스" }))
    .filter((x) => x.title)
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  return { items, issues: [] };
}

/* 편의시설: 순번,구분,위치,상세위치,위도,경도,비고 (odcloud 실제 응답, 2021-09-24 버전) */
export function normFacilities(rows: Row[]): Normalized<Facility> {
  const items = rows.map((r) => {
    const lat = Number(r["위도"]);
    const lon = Number(r["경도"]);
    return { id: s(r["순번"]), type: s(r["구분"]), place: s(r["위치"]), detail: s(r["상세위치"]) || undefined, lat: Number.isFinite(lat) && lat > 30 ? lat : undefined, lon: Number.isFinite(lon) && lon > 120 ? lon : undefined, note: s(r["비고"]) || undefined };
  });
  const covid = items.filter((i) => /코로나/.test(i.note ?? "")).length;
  return { items, issues: [`2021-09-24 버전(갱신 없음)`, covid ? `'코로나19로 사용불가' 비고 ${covid}건(현재 상태 불명)` : ""].filter(Boolean) };
}

/* 공연장 실감형 콘텐츠: 구분,순번,장소,파일명,홈페이지주소,확장자 — 14행 (odcloud 실제 응답, 2026-11-28) */
export function normRealistic(rows: Row[]): Normalized<VenueContentFile> {
  const items = rows
    .map((r) => ({ order: Number(r["순번"]) || 0, indoor: s(r["구분"]) !== "실외", venue: s(r["장소"]), file: s(r["파일명"]), format: s(r["확장자"]).toUpperCase(), url: s(r["홈페이지주소"]) }))
    .filter((r) => r.venue && r.file)
    .sort((a, b) => a.order - b.order);
  const noGlb = [...new Set(items.map((i) => i.venue))].filter((v) => !items.some((i) => i.venue === v && i.format === "GLB"));
  return { items, issues: noGlb.length ? [`GLB 없음: ${noGlb.join(", ")} (SKP·DAE만 제공 → 웹용 변환 필요)`] : [] };
}

/* 스포츠센터 종목정보: 종목코드,종목명,시작 종료일,등록일 (odcloud 실제 응답) */
export function normSportsItems(rows: Row[]): Normalized<SportsItem> {
  const items = rows.map((r) => {
    const [a, b] = s(r["시작 종료일"]).split("~");
    return { code: s(r["종목코드"]), name: s(r["종목명"]), start: date(a), end: s(b).startsWith("9999") ? "9999-12-31" : date(b), ongoing: s(b).startsWith("9999"), date: date(r["등록일"]) };
  });
  return { items, issues: ["'시작 종료일'이 '시작~종료' 한 칸에 들어 있음(종료 9999-12-31 = 운영 중)"] };
}

export const FILE_NORMALIZERS: Record<string, (rows: Row[]) => Normalized<unknown>> = {
  parkingCongestion: normParkingCongestion,
  eventsEn: normEventsEn,
  faq: normFaq,
  lawn: normLawn,
  skatingEvents: normSkatingEvents,
  sportsEvents: normSportsEvents,
  poolCourses: (r) => normCourses("poolCourses", r),
  sportsCourses: (r) => normCourses("sportsCourses", r),
  bundangCourses: (r) => normCourses("bundangCourses", r),
  ilsanCourses: (r) => normCourses("ilsanCourses", r),
  monthlyParking: normMonthlyParking,
  hotNews: normHotNews,
  facilities: normFacilities,
  realistic: normRealistic,
  sportsItems: normSportsItems,
};
