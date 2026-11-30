/**
 * 습득물 공고의 날짜 규칙(D-077, 순수 함수 — 서버·테스트 공용)
 * 근거(2026-11-30 KSClost 전수 1회 스캔, 57,376행):
 *  - regDate 는 글 작성일이 아니라 **적재 시각**이다(2019~2020년 공고가 모두 2021-12-27, 같은 공고가 적재마다 반복돼 57,376행 중 고유 공고 443건).
 *  - 본문 게시일 문구("2026 년 10 월 21 일 게시")가 접수일과 1년 가까이 어긋난 사례가 있다(2020년 4월 공고의 게시일 "2019 년 04 월 14 일" — 364일 차).
 * 우선순위: 표의 접수일자(가장 늦은 날) → 본문 게시일 → 제목 기간의 끝 날짜. 게시일이 접수일과 MISMATCH_DAYS 넘게 어긋나면 접수일자를 쓰고 불일치로 센다.
 */
export const MISMATCH_DAYS = 300; // 알려진 오기 사례가 364일 차라 365일 기준으로는 잡히지 않는다 → 약 10개월

const pad = (s: string) => s.padStart(2, "0");
const ymd = (y: string, m: string, d: string) => `${y}-${pad(m)}-${pad(d)}`;
const valid = (s: string) => {
  const t = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(t) && s.slice(0, 4) >= "2000" && s.slice(0, 4) <= "2099";
};

/** 표의 접수일자: "2024/10/20", "2026/ 10/ 9"(공백 섞임) */
export function receiptDates(text?: string): string[] {
  return [...(text ?? "").matchAll(/(20\d{2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{1,2})/g)].map((m) => ymd(m[1], m[2], m[3])).filter(valid);
}

/** 본문의 게시일: "2026 년 10 월 06 일 게시" */
export function postedDate(text?: string): string | undefined {
  const m = (text ?? "").match(/(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*게시/);
  const d = m ? ymd(m[1], m[2], m[3]) : undefined;
  return d && valid(d) ? d : undefined;
}

/** 제목 기간의 끝 날짜: "2024년 10월 20일 ~ 10월 23일까지"(둘째 날짜는 연도 생략) / "2026년 11월 18일까지" */
export function titlePeriodEnd(title?: string): string | undefined {
  const ds: string[] = [];
  let year: string | undefined;
  for (const m of (title ?? "").matchAll(/(?:(20\d{2})\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일/g)) {
    year = m[1] ?? year;
    if (year) ds.push(ymd(year, m[2], m[3]));
  }
  const ok = ds.filter(valid);
  return ok.length ? ok.sort().at(-1) : undefined;
}

export interface LostDateChoice {
  date?: string;
  basis?: "receipt" | "posted" | "title";
  receiptMax?: string;
  posted?: string;
  titleEnd?: string;
  /** 게시일이 접수일과 MISMATCH_DAYS 넘게 어긋남(게시일 오기로 보고 접수일자를 씀) */
  mismatch: boolean;
}

export function chooseLostDate(title?: string, text?: string): LostDateChoice {
  const rs = receiptDates(text).sort();
  const receiptMax = rs.at(-1);
  const posted = postedDate(text);
  const titleEnd = titlePeriodEnd(title);
  const mismatch = !!(receiptMax && posted && Math.abs(Date.parse(posted) - Date.parse(receiptMax)) / 864e5 > MISMATCH_DAYS);
  if (receiptMax) return { date: receiptMax, basis: "receipt", receiptMax, posted, titleEnd, mismatch };
  if (posted) return { date: posted, basis: "posted", receiptMax, posted, titleEnd, mismatch };
  if (titleEnd) return { date: titleEnd, basis: "title", receiptMax, posted, titleEnd, mismatch };
  return { receiptMax, posted, titleEnd, mismatch };
}

/** 같은 공고 판단 키(제목 + 본문). 적재마다 반복되는 같은 글을 하나로 */
export function lostDedupeKey(title?: string, description?: string) {
  return `${(title ?? "").trim()}|${(description ?? "").replace(/\s+/g, " ").trim()}`;
}

/** 목록에서 가장 최근 **습득물 공고** 날짜(화면 머리). 이관 안내 글(제목에 '이관')은 습득물 목록이 아니므로 뺀다(D-080) */
export function newestLostDate(items: { foundDate: string; item?: string }[]): string | undefined {
  let best: string | undefined;
  for (const i of items) if (!/이관/.test(i.item ?? "") && /^\d{4}-\d{2}-\d{2}$/.test(i.foundDate) && (!best || i.foundDate > best)) best = i.foundDate;
  return best;
}

/** 공고 목록의 게시일 불일치 건수(docs/data-feedback 근거 숫자) */
export function countDateMismatches(items: { item: string; detail?: string }[]): number {
  return items.filter((i) => chooseLostDate(i.item, i.detail).mismatch).length;
}
