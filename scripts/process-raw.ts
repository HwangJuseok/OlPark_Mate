/**
 * data/raw/*.csv (data.go.kr 원본, CP949) → data/processed/<key>.json (정규화 + source 메타)
 * 모든 컬럼명은 실제 CSV 헤더에서 확인한 값만 사용한다 (docs/datasets/*.md).
 *
 * 사용: npx tsx scripts/process-raw.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import iconv from "iconv-lite";
import Papa from "papaparse";
import { DATASET_MAP } from "../lib/data/registry";
import type {
  CenterEvent,
  CongestionLevel,
  CongestionRecord,
  CourseItem,
  EventItem,
  FaqItem,
  LawnArea,
} from "../lib/data/types";
import { inferVenue } from "../lib/data/venues";

const RAW = path.resolve("data/raw");
const OUT = path.resolve("data/processed");
mkdirSync(OUT, { recursive: true });

type Row = Record<string, string>;
const quality: Record<string, { rows: number; kept: number; issues: string[] }> = {};

function load(key: string): Row[] {
  const file = path.join(RAW, `${key}.csv`);
  if (!existsSync(file)) throw new Error(`missing ${file} (run: node scripts/fetch-filedata.mjs)`);
  const buf = readFileSync(file);
  // BOM 있는 UTF-8 이면 그대로, 아니면 CP949 (data.go.kr 원본은 CP949 로 확인)
  const text = buf[0] === 0xef && buf[1] === 0xbb ? buf.toString("utf8").slice(1) : iconv.decode(buf, "cp949");
  const { data } = Papa.parse<Row>(text, { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
  return data;
}

function save<T>(key: string, items: T[], rows: number, issues: string[] = [], note?: string) {
  const info = DATASET_MAP[key];
  quality[key] = { rows, kept: items.length, issues };
  writeFileSync(
    path.join(OUT, `${key}.json`),
    JSON.stringify(
      {
        source: { key, dataset: info.nameKo, provider: info.provider, url: info.url, mode: "file" },
        fetchedAt: new Date().toISOString(),
        note,
        items,
      },
      null,
      0
    )
  );
  console.log(`${key.padEnd(18)} rows=${rows} kept=${items.length}${issues.length ? "  ⚠ " + issues.join(" / ") : ""}`);
}

const s = (v?: string) => (v ?? "").replace(/\s+/g, " ").trim();
const date = (v?: string) => {
  const m = s(v).match(/(\d{4})[-./]?(\d{2})[-./]?(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : undefined;
};
const int = (v?: string) => {
  const n = Number(s(v).replace(/[^\d.-]/g, ""));
  return s(v) && Number.isFinite(n) ? n : undefined;
};

/* ── 주차장 혼잡도: 일련번호,주차장아이디,주차구역,혼잡도,등록일,등록시간 ── */
{
  const rows = load("parkingCongestion");
  const LV: Record<string, CongestionLevel> = { 원활: "smooth", 혼잡: "busy", 만차: "full" };
  let suspicious = 0;
  const items: CongestionRecord[] = [];
  for (const r of rows) {
    const level = LV[s(r["혼잡도"])];
    const d = date(r["등록일"]);
    if (!level || !d) continue;
    const t = s(r["등록시간"]);
    const [hh, mm, ss] = t.split(":");
    // 품질 이슈: 등록시간의 분:초가 등록일의 월:일과 같은 레코드가 다수 → 분·초는 신뢰하지 않고 시(hour)만 사용
    if (mm === d.slice(5, 7) && ss === d.slice(8, 10)) suspicious++;
    items.push({ id: s(r["일련번호"]), lotId: s(r["주차장아이디"]), zone: s(r["주차구역"]), level, levelKo: s(r["혼잡도"]), date: d, hour: hh ? Number(hh) : null, rawTime: t });
  }
  const zoneIds: Record<string, Set<string>> = {};
  for (const it of items) (zoneIds[it.zone] ??= new Set()).add(it.lotId);
  const dupZones = Object.entries(zoneIds).filter(([, v]) => v.size > 1).map(([k, v]) => `${k}(${[...v].join(",")})`);
  save("parkingCongestion", items, rows.length, [
    `등록시간 분:초가 등록일 월:일과 동일한 레코드 ${suspicious}/${items.length}건 → 시(hour)만 사용`,
    ...(dupZones.length ? [`동일 주차구역에 주차장아이디가 여러 개: ${dupZones.join(", ")}`] : []),
  ]);
}

/* ── 영문 공연정보: 일련번호,공연제목,조회수,상세주소,공연이미지,공연일자 ── */
{
  const rows = load("eventsEn");
  const items: EventItem[] = rows
    .map((r) => {
      const d = date(r["공연일자"]);
      if (!d || !s(r["공연제목"])) return null;
      const v = inferVenue(r["공연제목"]);
      return {
        id: s(r["일련번호"]),
        title: s(r["공연제목"]).replace(/[＂"]/g, '"'),
        venue: v?.id,
        venueInferred: !!v,
        startDate: d,
        url: s(r["상세주소"]) || undefined,
        imageUrl: s(r["공연이미지"]) || undefined,
        lang: "en" as const,
        hits: int(r["조회수"]),
      };
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const noVenue = items.filter((i) => !i.venue).length;
  save("eventsEn", items, rows.length, [`공연장 컬럼 없음 → 제목 키워드로 추정, 추정 불가 ${noVenue}건`, "공연일자는 시작일 1개만 제공(종료일·시작시각 없음)"]);
}

/* ── FAQ: 순번,일련번호,카테고리,제목,내용,등록일 ── */
{
  const rows = load("faq");
  const items: FaqItem[] = rows.map((r) => ({ id: s(r["일련번호"]), category: s(r["카테고리"]), question: s(r["제목"]), answer: s(r["내용"]), date: date(r["등록일"]) }));
  const lead = rows.filter((r) => r["카테고리"] !== s(r["카테고리"])).length;
  save("faq", items, rows.length, [lead ? `카테고리 앞뒤 공백 ${lead}건` : "", "문장부호(마침표·물음표)가 제거된 상태로 제공"].filter(Boolean));
}

/* ── 잔디시설: 순서,장소,개방시간,개방내용,링크 ── */
{
  const rows = load("lawn");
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
  save("lawn", items, rows.length, [dups.length ? `장소 중복: ${dups.join(", ")}` : "", "'개방시간' 컬럼에 시간 대신 '개방시간' 문자열이 들어 있음"].filter(Boolean));
}

/* ── 스케이트장 이벤트: 순번,스케이트장이벤트일련번호,제목,이벤트시작일자,이벤트종료일자,마감구분,파일경로,등록일자 ── */
{
  const rows = load("skatingEvents");
  const items: CenterEvent[] = rows.map((r) => ({ id: s(r["스케이트장이벤트일련번호"]), center: "올림픽공원 스케이트장", title: s(r["제목"]), start: date(r["이벤트시작일자"]), end: date(r["이벤트종료일자"]), imageUrl: s(r["파일경로"]) || undefined, date: date(r["등록일자"]) }));
  save("skatingEvents", items, rows.length, ["2012~2015년 데이터(1회성) — 현재 운영 여부는 스케이트장 공지 API로 확인 필요"]);
}

/* ── 스포츠센터 이벤트: 일련번호,이벤트 일련번호,스포츠센터,제목,홈페이지링크,시작일,종료일,첨부링크,등록일 ── */
{
  const rows = load("sportsEvents");
  const items: CenterEvent[] = rows.map((r) => ({ id: s(r["이벤트 일련번호"]) || s(r["일련번호"]), center: s(r["스포츠센터"]), title: s(r["제목"]), start: date(r["시작일"]), end: date(r["종료일"]), url: s(r["홈페이지링크"]) || undefined, imageUrl: s(r["첨부링크"]) || undefined, date: date(r["등록일"]) }));
  const blank = items.filter((i) => !i.start).length;
  save("sportsEvents", items, rows.length, [`시작일 공란 ${blank}건`]);
}

/* ── 강좌정보 4종 (센터별 헤더 상이) ── */
function courseRows(key: string, center: string, map: (r: Row) => Omit<CourseItem, "center" | "ongoing">, issues: string[]) {
  const rows = load(key);
  const items: CourseItem[] = rows.map((r) => {
    const c = map(r);
    return { ...c, center, ongoing: (c.end ?? "").startsWith("9999") };
  });
  // 동일 강좌가 기간별로 여러 행 → 앱에서는 "현재 운영(종료일 9999-12-31)" 또는 최근 시작 행만 사용
  const current = items.filter((i) => i.ongoing);
  save(key, current.length ? current : items.slice(0, 500), rows.length, [...issues, `전체 ${items.length}행 중 종료일 9999-12-31(현재 운영) ${current.length}행만 저장`]);
}
const split = (v?: string) => {
  const [a, b] = s(v).split("~");
  return { start: date(a), end: b ? (s(b).startsWith("9999") ? "9999-12-31" : date(b)) : undefined };
};
// 올림픽수영장: 일련번호,강좌번호,강좌서브번호,시작월,강좌코드명,강좌명,시작종료시간,정원,요일,강습반,강좌금액,시작종료일자,링크주소
courseRows("poolCourses", "올림픽수영장", (r) => ({ id: `${s(r["강좌번호"])}-${s(r["강좌서브번호"])}`, sport: s(r["강좌코드명"]), name: s(r["강좌명"]), time: s(r["시작종료시간"]), days: s(r["요일"]), target: s(r["강습반"]) || undefined, capacity: int(r["정원"]), fee: int(r["강좌금액"]), ...split(r["시작종료일자"]) }), []);
// 올림픽스포츠센터: 일련번호,강좌일련번호,강좌서브일련번호,수강월,종목,강좌명,수강시간,정원,수강요일,수강대상,수강금액,수강시작일,수강종료일
courseRows("sportsCourses", "올림픽스포츠센터", (r) => ({ id: `${s(r["강좌일련번호"])}-${s(r["강좌서브일련번호"])}`, sport: s(r["종목"]), name: s(r["강좌명"]), time: s(r["수강시간"]), days: s(r["수강요일"]), target: s(r["수강대상"]) || undefined, capacity: int(r["정원"]), fee: int(r["수강금액"]), start: date(r["수강시작일"]), end: s(r["수강종료일"]).startsWith("9999") ? "9999-12-31" : date(r["수강종료일"]) }), ["수강대상 공란 다수(상세페이지 유의사항)"]);
// 분당: 일련번호,강좌번호,시작월일,종목,강좌명,시작종료시간,정원,요일,강습반,금액,시작일,종료일
courseRows("bundangCourses", "분당올림픽스포츠센터", (r) => ({ id: `${s(r["강좌번호"])}-${s(r["일련번호"])}`, sport: s(r["종목"]), name: s(r["강좌명"]).replace(/★+/g, "").trim(), time: s(r["시작종료시간"]), days: s(r["요일"]), target: s(r["강습반"]) || undefined, capacity: int(r["정원"]), fee: int(r["금액"]), start: date(r["시작일"]), end: s(r["종료일"]).startsWith("9999") ? "9999-12-31" : date(r["종료일"]) }), ["강좌명에 장식 문자(★) 포함", "금액 공란 존재"]);
// 일산: 일련번호,강좌번호,강좌서브번호,시작월,강좌코드명,강좌명,시작종료시간,정원,요일,강습반,강좌금액,시작종료일자,링크주소
courseRows("ilsanCourses", "일산올림픽스포츠센터", (r) => ({ id: `${s(r["강좌번호"])}-${s(r["강좌서브번호"])}`, sport: s(r["강좌코드명"]), name: s(r["강좌명"]), time: s(r["시작종료시간"]), days: s(r["요일"]), target: s(r["강습반"]) || undefined, capacity: int(r["정원"]), fee: int(r["강좌금액"]), ...split(r["시작종료일자"]) }), ["시작월이 시작종료일자와 불일치하는 행 존재(예: 시작월 2026-12-26)"]);

writeFileSync(path.join(OUT, "_quality-file.json"), JSON.stringify({ generatedAt: new Date().toISOString(), datasets: quality }, null, 2));
console.log("→ data/processed/_quality-file.json");
