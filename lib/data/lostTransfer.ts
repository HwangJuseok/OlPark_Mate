/**
 * 습득물 이관 안내 → 이관 기록(D-080, 순수 함수 — 서버·화면·테스트 공용)
 * 근거(2026-11-30, KSClost 마지막 구간 고유 공고 299건): 보관 위치는 구조화 필드가 없고 **별도 글**(제목에 "이관", 28건)이나
 * 목록 글 끝 문장(1건)에만 있다. 2024-11 부터 약 한 달마다(이관일 간격 20~63일, 22회) 그때까지 접수한 물건을 경찰서로 넘긴다(2016~2017년 6회는 약 분기마다):
 *   "2026년 10월 29일 ~11월 16일 까지 습득물은 유실물 처리 규정에 의해 11월 18일자로 송파경찰서로 이관 되었습니다."
 *   "2025년 01월 01일 까지 습득물은 유실물 처리 규정에 의해 1월 07일자로 경찰서로 이관 되었습니다."
 *   "2024년 10월 23일 이전 습득물은 유실물 처리 규정에 의해 11월 12일자로 경찰서로 이관 되었습니다."
 *   "2016년 6월 30일 이전 입고된 습득물들에 관해서는 2016년 7월 19일 부로 송파경찰서 생활질서계로 이관 되었음을 알려드립니다."
 * 이관 판정은 이 API 문장만으로 한다. 문장으로 판정할 수 없으면 '확인 필요'로 둔다(꾸미지 않는다).
 */
const DAY = 864e5;
const pad = (s: string | number) => String(s).padStart(2, "0");
const ymd = (y: string | number, m: string | number, d: string | number) => `${y}-${pad(m)}-${pad(d)}`;
const t = (s: string) => Date.parse(`${s}T00:00:00Z`);
const addDays = (s: string, n: number) => new Date(t(s) + n * DAY).toISOString().slice(0, 10);

export interface TransferSentence {
  /** 문장에 적힌 습득 기간의 시작(없으면 '~까지/이전'만 적힌 글) */
  from?: string;
  /** 습득 기간의 끝 */
  to: string;
  /** 이관 날짜 */
  on: string;
  /** 문장에 적힌 넘긴 곳: "송파경찰서" 또는 "경찰서" */
  police: string;
}
export interface LostTransfer extends TransferSentence {
  /** 판정에 쓰는 기간 시작: 문장의 시작일, 없으면 바로 앞 이관의 끝 다음 날(앞 이관이 없거나 멀면 끝 − 이관 주기) */
  from: string;
  explicitFrom: boolean;
}

/** 앞뒤 이관 사이가 이보다 멀면 이어진 기록으로 보지 않는다(예: 2016년 → 2024년) */
const CHAIN_GAP_DAYS = 120;
/** 이관 기록이 부족할 때의 주기 기본값(일) — 2025-01 ~ 2026-11 이관 20회의 간격이 20~63일 */
export const DEFAULT_CYCLE_DAYS = 63;

/** 글 한 건(제목 + 본문)에서 이관 문장을 모두 찾는다 */
export function parseTransferSentences(text?: string): TransferSentence[] {
  const s = (text ?? "").replace(/\s+/g, " ");
  const out: TransferSentence[] = [];
  // A: "YYYY년 M월 D일 [~ [YYYY년] M월 D일] 까지|이전 습득물은 … [YYYY년] M월 D일자로 (송파)경찰서로 이관"
  const A = /(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(?:~\s*(?:(20\d{2})\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*)?(?:까지|이전)\s*습득물은[^.]{0,60}?(?:(20\d{2})\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*자로\s*((?:송파)?경찰서)[^.]{0,20}?이관/g;
  for (const m of s.matchAll(A)) {
    const first = ymd(m[1], m[2], m[3]);
    const hasRange = !!m[5];
    let to = first;
    if (hasRange) {
      const y2 = m[4] ?? (Number(m[5]) < Number(m[2]) ? String(Number(m[1]) + 1) : m[1]); // 12월 ~ 1월처럼 해를 넘는 기간
      to = ymd(y2, m[5], m[6]);
    }
    const toYear = Number(to.slice(0, 4));
    const onYear = m[7] ?? String(Number(m[8]) < Number(to.slice(5, 7)) ? toYear + 1 : toYear); // 12월 접수분을 1월에 이관
    out.push({ from: hasRange ? first : undefined, to, on: ymd(onYear, m[8], m[9]), police: m[10] });
  }
  // B(2016년 글): "YYYY년 M월 D일 이전 입고된 습득물들에 관해서는 YYYY년 M월 D일 부로 송파경찰서 … 이관"
  const B = /(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*이전\s*입고된\s*습득물[^.]{0,30}?(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*부로\s*(송파경찰서)[^.]{0,30}?이관/g;
  for (const m of s.matchAll(B)) out.push({ to: ymd(m[1], m[2], m[3]), on: ymd(m[4], m[5], m[6]), police: m[7] });
  return out.filter((x) => Number.isFinite(t(x.to)) && Number.isFinite(t(x.on)) && t(x.on) >= t(x.to) && (!x.from || t(x.from) <= t(x.to)));
}

/** 이 글이 이관 안내인가(제목 기준) */
export const isTransferNotice = (title?: string) => /이관/.test(title ?? "");

/**
 * 추정 이관 주기(일): **가장 최근에 이어진 기록**(이관일 사이가 CHAIN_GAP_DAYS 이하로 이어지는 구간)의 이관일 간격 최댓값.
 * 2016~2017년(약 분기마다, 70~106일)과 2024-11 이후(약 한 달마다, 20~63일)는 운영 방식이 달라 최근 것만 본다. 기록이 2건 미만이면 기본값
 */
export function transferCycleDays(list: { on: string }[]): number {
  const ons = [...new Set(list.map((x) => x.on))].sort().reverse();
  let max = 0;
  for (let i = 1; i < ons.length; i++) {
    const gap = (t(ons[i - 1]) - t(ons[i])) / DAY;
    if (gap > CHAIN_GAP_DAYS) break; // 더 옛 기록은 다른 운영 시기
    if (gap > max) max = gap;
  }
  return max || DEFAULT_CYCLE_DAYS;
}

/** 공고 목록(제목 item + 본문 detail)에서 이관 기록을 만든다(끝 날짜 오름차순, 같은 기록은 하나로) */
export function buildTransfers(posts: { item?: string; detail?: string }[]): LostTransfer[] {
  const seen = new Map<string, TransferSentence>();
  for (const p of posts) for (const s of parseTransferSentences(`${p.item ?? ""}. ${p.detail ?? ""}`)) {
    const k = `${s.to}|${s.on}`;
    const prev = seen.get(k);
    if (!prev || (!prev.from && s.from)) seen.set(k, s);
  }
  const sorted = [...seen.values()].sort((a, b) => a.to.localeCompare(b.to) || a.on.localeCompare(b.on));
  const cycle = transferCycleDays(sorted);
  return sorted.map((s, i) => {
    if (s.from) return { ...s, from: s.from, explicitFrom: true };
    const prev = sorted[i - 1];
    const chained = prev && (t(s.to) - t(prev.to)) / DAY <= CHAIN_GAP_DAYS;
    return { ...s, from: chained ? addDays(prev.to, 1) : addDays(s.to, -(cycle - 1)), explicitFrom: false };
  });
}

/** 접수일이 든 이관 기록(없으면 undefined) */
export function transferFor(date: string, transfers: LostTransfer[]): LostTransfer | undefined {
  return transfers.find((x) => x.from <= date && date <= x.to);
}

/** 가장 최근 이관(이관일 기준) */
export function latestTransfer(transfers: LostTransfer[]): LostTransfer | undefined {
  return [...transfers].sort((a, b) => b.on.localeCompare(a.on) || b.to.localeCompare(a.to))[0];
}
