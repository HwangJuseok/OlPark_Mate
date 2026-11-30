import "server-only";
import { createAdapter } from "./adapter";
import { bodyImage, fetchKcisa, htmlToText, parsePeriod, type KcisaRecord } from "./kcisa";
import { maskPII } from "./mask";
import { datasetInfo } from "./registry";
import type { BoardPost, BookItem, CourseItem, NatureItem } from "./types";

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
    // 게시판형 응답은 본문 HTML 에 이미지가 내장되면 50건만으로도 2MB 를 넘는다(스포츠센터 35.6MB, 2026-12-01 에는 일산 공지도 넘음).
    // 2MB 를 넘으면 Next 데이터 캐시에 못 들어가고 Next 가 **키가 든 요청 주소 전체를 경고 로그에 남긴다** → 게시판형은 늘 no-store 로 받는다(키를 로그에 남기지 않는 원칙).
    // 어댑터 메모리 캐시(1시간)와 저장본이 있으므로 화면은 그대로다
    fetchLive: () => fetchKcisa(key, datasetInfo(key).endpoint!, { numOfRows: 50, ...opts, noStore: true }), // 타임아웃은 fetchKcisaPage 기본값(배경 12초 / 화면 대기 2.5초), 어댑터가 넘기면 그 값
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

