import { createAdapter } from "../adapter";
import { fetchKcisaPage, htmlToText, parsePeriod, type KcisaRecord } from "../kcisa";
import { maskPII } from "../mask";
import { datasetInfo } from "../registry";
import type { LostItem } from "../types";

/**
 * 올림픽공원 및 미사경정공원 유실물 — api.kcisa.kr/openapi/service/rest/meta/KSClost (KCISA_KEY_LOSTITEMS)
 * 실제 호출 확인: totalCount 57,376. 개별 물품 레코드가 아니라 **습득물 공고 게시글**
 *   (title "2024년 10월 20일 ~ 10월 23일까지 습득물 현황입니다.", collectionDb "올림픽공원 유실물 정보(공지)",
 *    description = 물품 표가 들어 있는 HTML, 안내센터명 포함). 간헐적 504(10초 게이트웨이 타임아웃, 요청 건수와 무관) 확인 → 재시도 2회.
 * 정규화: 공고 1건 = 1항목. 본문 텍스트(개인정보 마스킹)를 detail 로 보관하고 검색은 제목+본문 대상.
 */
export const lostItems = createAdapter<KcisaRecord[], LostItem>({
  key: "lostItems",
  ttl: 3600,
  fetchLive: async () => (await fetchKcisaPage("lostItems", datasetInfo("lostItems").endpoint!, { numOfRows: 50, revalidate: 3600, timeoutMs: 15000 })).items,
  normalize: (raw) =>
    raw
      .map((r, i): LostItem | null => {
        if (!r.title) return null;
        const text = htmlToText(r.description);
        const d = parsePeriod(r.title).start ?? parsePeriod(text).start ?? parsePeriod(r.regDate).start;
        if (!d) return null;
        const center = text.match(/\(([^)]*안내센터)\)/)?.[1];
        return {
          id: r.uci || `lost-${i}`,
          item: maskPII(r.title.trim())!,
          detail: maskPII(text.slice(0, 2000)),
          place: center,
          foundDate: d,
          park: /미사/.test(`${r.collectionDb} ${text}`) ? "미사경정공원" : "올림픽공원",
          status: "공고",
        };
      })
      .filter((x): x is LostItem => !!x)
      .sort((a, b) => b.foundDate.localeCompare(a.foundDate)),
});
