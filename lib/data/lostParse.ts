/**
 * 습득물 공고 본문 → 물건 단위 목록
 * 실제 본문(유실물 API, 50건 중 48건에 표 있음):
 *   "(평화의 광장 안내센터) 습득물 공고 … 접수일자 품 명 수 량 습득장소 형상 · 모양 · 색채 · 품질 · 특징 등 비 고
 *    2024/10/20 카드지갑 1 소마미술관 부근 상호명, 색상, 형태 등으로 확인 가능
 *    2024/10/23 머니클립 1 공원 내 상호명, 색상, 성함 등으로 확인 가능 연락완료 ※평화의 광장 습득물은 … 문의"
 *   한 공고에 안내센터 구역이 둘(평화의 광장·만남의 광장) 들어 있기도 하다.
 * 규칙: 센터 구역별로 '비 고' 뒤 ~ '※' 앞을 표로 보고, 날짜(YYYY/M/D)마다 한 줄.
 *   한 줄 = 품명 + 수량(숫자) + 습득장소 + 확인 방법(상호명·색상·성함… 으로 시작) + [연락완료]
 */
export interface LostEntry {
  date: string; // YYYY-MM-DD 접수일
  item: string;
  qty?: number;
  place?: string;
  how?: string; // 본인 확인 방법
  contacted?: boolean; // '연락완료' 등 — 주인과 연락됨
  center?: string; // 보관 안내센터
  /** 검색 도구가 덧붙이는 공고 정보 */
  park?: string;
  postTitle?: string;
  postDate?: string;
}

const HOW_START = /(상호명|색상|성함|이름|형태|브랜드|모델|특징|내용물|외관|기종)/;
const DONE = /\s*(연락\s*완료|인계\s*완료|수령\s*완료|반환\s*완료)\s*$/;

export function parseLostEntries(detail?: string): LostEntry[] {
  if (!detail) return [];
  const out: LostEntry[] = [];
  const parts = detail.split(/(?=\([^()]{2,20}안내센터\)\s*습득물\s*공고)/);
  for (const part of parts) {
    const center = part.match(/^\(([^()]{2,20}안내센터)\)/)?.[1];
    const afterHeader = part.split(/비\s*고/).slice(1).join(" ");
    if (!afterHeader) continue;
    const table = afterHeader.split("※")[0];
    // 접수일자는 "2024/10/20" 또는 공백이 섞인 "2026/ 10/ 9"(2026년 공고 실측, D-077)
    const rows = table
      .split(/(?=\d{4}\s*\/\s*\d{1,2}\s*\/\s*\d{1,2})/)
      .map((s) => s.trim())
      .filter((s) => /^\d{4}\s*\/\s*\d{1,2}\s*\/\s*\d{1,2}/.test(s));
    for (const row of rows) {
      const d = row.match(/^(\d{4})\s*\/\s*(\d{1,2})\s*\/\s*(\d{1,2})/)!;
      const date = `${d[1]}-${d[2].padStart(2, "0")}-${d[3].padStart(2, "0")}`;
      let rest = row.slice(d[0].length).trim();
      const contacted = DONE.test(rest);
      rest = rest.replace(DONE, "").trim();
      const m = rest.match(/^(.+?)\s+(\d{1,3})\s+(.+)$/);
      if (!m) {
        if (rest) out.push({ date, item: rest, contacted, center });
        continue;
      }
      const [, item, qty, tail] = m;
      const hi = tail.search(HOW_START);
      const place = (hi > 0 ? tail.slice(0, hi) : hi === 0 ? "" : tail).trim() || undefined;
      const how = hi >= 0 ? tail.slice(hi).trim() : undefined;
      out.push({ date, item: item.trim(), qty: Number(qty), place, how, contacted, center });
    }
  }
  return out;
}
