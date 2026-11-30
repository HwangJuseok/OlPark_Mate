import "server-only";
import { createAdapter } from "./adapter";
import { bodyImage, fetchKcisa, htmlToText, parsePeriod, type KcisaRecord } from "./kcisa";
import { maskPII } from "./mask";
import { datasetInfo } from "./registry";
import type { BoardPost, BookItem, CourseItem, MemberStat, NatureItem } from "./types";

/**
 * 문화데이터광장 Dublin Core 형 응답(title, regDate, description, spatial(Coverage), temporal(Coverage), url,
 * referenceIdentifier …)을 공통 형태로 정규화하는 팩토리. 필드 목록은 각 상세페이지에서 확인 (docs/datasets/*.md).
 */
const clean = (s?: string) => htmlToText(s);
const img = (r: KcisaRecord) => {
  const v = r.referenceIdentifier || r.reference;
  return v && /^https?:\/\//.test(v) ? v : undefined;
};

export function boardAdapter(key: string, category?: string, opts: { timeoutMs?: number; noStore?: boolean } = {}) {
  return createAdapter<KcisaRecord[], BoardPost>({
    key,
    ttl: 3600,
    fetchLive: () => fetchKcisa(key, datasetInfo(key).endpoint!, { numOfRows: 50, ...opts }), // 타임아웃은 fetchKcisaPage 기본값(배경 12초 / 화면 대기 2.5초), 어댑터가 넘기면 그 값
    normalize: (raw) =>
      raw
        .filter((r) => clean(r.title))
        .map((r, i) => {
          const title = maskPII(clean(r.title))!;
          const body = bodyImage(r.description);
          // 본문이 이미지뿐이면 alt 를 요약으로(제목을 되풀이하거나 너무 짧은 alt 는 버림)
          const alt = body.alt && body.alt.length >= 15 && body.alt !== title ? body.alt : undefined;
          return {
            id: r.uci || `${key}-${i}`,
            title,
            date: parsePeriod(r.regDate ?? r.temporal).start,
            summary: maskPII((clean(r.description) || alt || "").slice(0, 400)) || undefined,
            url: r.url && /^https?:/.test(r.url) ? r.url : undefined,
            imageUrl: img(r) ?? body.src,
            category,
          };
        })
        .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")),
  });
}

export function natureAdapter(key: string, kind: NatureItem["kind"]) {
  return createAdapter<KcisaRecord[], NatureItem>({
    key,
    ttl: 86400,
    fetchLive: () => fetchKcisa(key, datasetInfo(key).endpoint!, { numOfRows: 300 }),
    normalize: (raw) =>
      raw
        .filter((r) => clean(r.title))
        .map((r, i) => ({
          id: r.uci || `${key}-${i}`,
          name: clean(r.title),
          kind,
          description: clean([r.description, r.subDescription].filter(Boolean).join(" ")).slice(0, 300) || undefined,
          imageUrl: img(r),
          season: clean(r.temporalCoverage) || undefined,
          place: clean(r.spatial ?? r.spatialCoverage) || undefined,
        })),
  });
}

export function booksAdapter(key: string) {
  return createAdapter<KcisaRecord[], BookItem>({
    key,
    ttl: 86400,
    fetchLive: () => fetchKcisa(key, datasetInfo(key).endpoint!, { numOfRows: 100 }),
    normalize: (raw) =>
      raw.filter((r) => clean(r.title)).map((r, i) => ({ id: r.localId || r.uci || `book-${i}`, title: clean(r.title), author: clean(r.creator) || undefined, publisher: clean(r.contributor) || undefined, category: clean(r.subjectCategory ?? r.subject) || undefined, url: r.url, imageUrl: img(r) })),
  });
}

export function eduCoursesAdapter(key: string) {
  return createAdapter<KcisaRecord[], CourseItem>({
    key,
    ttl: 86400,
    fetchLive: () => fetchKcisa(key, datasetInfo(key).endpoint!, { numOfRows: 100 }),
    normalize: (raw) =>
      raw.filter((r) => clean(r.title)).map((r, i) => ({ id: `edu-${i}`, center: "올림픽공원 평생교육원", sport: clean(r.subjectCategory) || "교육", name: clean(r.title), time: clean(r.temporalCoverage) || undefined, fee: Number(String(r.charge ?? "").replace(/[^\d]/g, "")) || undefined, ongoing: true })),
  });
}

/** 스포츠센터 운영현황(월회원) — '회원' 뒤 숫자 패턴 파싱, 실패 시 fixture.
 * 실측(2026-11-28, 키 발급 후): 31,968건 모두 2015 백서 목차("올림픽수영장 월회원 1월" + 백서 쪽 링크)뿐이고 회원 수 숫자가 없다 → 항상 fixture */
export function membersAdapter(key: string) {
  return createAdapter<KcisaRecord[], MemberStat>({
    key,
    ttl: 86400,
    fetchLive: () => fetchKcisa(key, datasetInfo(key).endpoint!, { numOfRows: 200 }),
    normalize: (raw) =>
      raw
        .map((r): MemberStat | null => {
          const txt = [r.title, r.description, r.temporal, r.extent].join(" ");
          const ym = txt.match(/(20\d{2})\s*[년.\-/]\s*(\d{1,2})/);
          const n = txt.match(/회원[^\d]{0,8}([\d,]+)/);
          if (!ym || !n) return null;
          return { center: clean(r.spatialCoverage) || clean(r.creator) || "스포츠센터", sport: clean(r.subjectCategory) || "전체", year: +ym[1], month: +ym[2], members: Number(n[1].replace(/,/g, "")) };
        })
        .filter((x): x is MemberStat => !!x),
  });
}
