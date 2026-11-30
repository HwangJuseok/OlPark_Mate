/**
 * 유실물 항목의 보관 상태(화면 표시 전용, D-076 L1). 근거: 공고 문구 "습득물은 보통 6개월 보관한 뒤 처분되거나 경찰서로 넘겨져요"(messages.lost.keepNote)
 * → 접수일로부터 183일이 지나면 '보관 기간 지남 — 문의 필요'. 주인과 연락된 항목은 '주인 연락됨'. 데이터 값은 바꾸지 않는다.
 */
export const KEEP_DAYS = 183;
export type LostStatus = "contacted" | "expired" | "waiting";
export function lostStatus(e: { date: string; contacted?: boolean }, nowMs: number): LostStatus {
  if (e.contacted) return "contacted";
  return (nowMs - Date.parse(`${e.date}T00:00:00+09:00`)) / 864e5 > KEEP_DAYS ? "expired" : "waiting";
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

/** 머리글 요약용: 전체 중 아직 보관 중(문의하면 찾을 수 있는) 개수 */
export function lostSummary(entries: { date: string; contacted?: boolean }[], nowMs: number) {
  const kept = entries.filter((e) => lostStatus(e, nowMs) === "waiting").length;
  return { n: entries.length, kept }; // messages.lost.entriesSummary 의 {n}·{kept}
}
