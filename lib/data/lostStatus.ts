/**
 * 유실물 항목의 보관 상태(D-080 — D-076 L1 의 '접수일 + 183일' 규칙을 대체).
 * 183일 규칙의 근거였던 "6개월 자체 보관 후 처분"은 2024-10-31 공고 한 건의 문장이고, 2024-11-12 공고부터는
 * 약 한 달마다 접수분을 (송파)경찰서로 넘긴다고 안내한다(lib/data/lostTransfer.ts). 그래서 이관된 물건을 '안내센터 보관 중'으로 잘못 보여 주었다.
 *  - contacted  : 공고 표에 연락완료·반환완료 등이 적힘 → 주인 연락됨
 *  - transferred: 접수일이 이관 안내의 습득 기간 안 → (송파)경찰서로 이관됨(이관일)
 *  - held       : 가장 최근 이관 기간 뒤에 접수됐고 이관 주기(이관일 간격의 최댓값) 안 → 안내센터 보관 중(이관 예정)
 *  - check      : 그 밖(이관 안내 사이 빈 기간, 이관 안내가 없는 옛 물건 등) → 보관 위치 확인 필요
 * 판정은 API 공고 문장만으로 한다. 데이터 값은 바꾸지 않는다.
 */
import { latestTransfer, transferCycleDays, transferFor, type LostTransfer } from "./lostTransfer";

export type LostStatus = "contacted" | "transferred" | "held" | "check";
export interface LostStatusResult {
  status: LostStatus;
  /** transferred 일 때 그 이관 기록 */
  transfer?: LostTransfer;
}

export function lostStatus(e: { date: string; contacted?: boolean }, transfers: LostTransfer[], nowMs: number): LostStatusResult {
  if (e.contacted) return { status: "contacted" };
  const tr = transferFor(e.date, transfers);
  if (tr) return { status: "transferred", transfer: tr };
  const last = latestTransfer(transfers);
  if (last && e.date > last.to) {
    const ageDays = (nowMs - Date.parse(`${e.date}T00:00:00+09:00`)) / 864e5;
    if (ageDays <= transferCycleDays(transfers)) return { status: "held" };
  }
  return { status: "check" };
}

/** 화면 표시용 묶기(D-076 L2): 같은 접수일·품명·장소는 한 줄로, dup = 묶인 원본 행 수. 원본 데이터·도구 응답은 그대로 */
export function groupLostEntries<T extends { date: string; item: string; place?: string }>(entries: T[]): (T & { dup: number })[] {
  const out: (T & { dup: number })[] = [];
  const idx = new Map<string, number>();
  for (const e of entries) {
    const k = `${e.date}|${e.item}|${e.place ?? ""}`;
    const at = idx.get(k);
    if (at === undefined) {
      idx.set(k, out.length);
      out.push({ ...e, dup: 1 });
    } else out[at].dup++;
  }
  return out;
}

/** 머리글 요약용: 전체 n 과 상태별 개수(messages.lost.entriesSummary* 의 자리표시자 이름과 같다) */
export function lostSummary(entries: { date: string; contacted?: boolean }[], transfers: LostTransfer[], nowMs: number) {
  const c = { n: entries.length, held: 0, transferred: 0, check: 0, contacted: 0 };
  for (const e of entries) c[lostStatus(e, transfers, nowMs).status]++;
  return c;
}
