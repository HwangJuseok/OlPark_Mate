import { showDates, type MyShow } from "@/lib/myshow";

export type UpcomingShow = Omit<MyShow, "date">;
export type Upcoming = { show: UpcomingShow; date: string; days: number };

/** 두 날짜(YYYY-MM-DD) 사이 일수 — 오늘이면 0 */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

/**
 * 홈 초록 영역 오른쪽 '다가오는 공연' 한 건 고르기(2026-12-01).
 *  - 후보: 홈 '오늘 공연·행사' 카드가 이미 받은 공연 목록(새 API 호출 없음) 중 오늘(KST) 이후에 시작하는 공연.
 *    이미 시작해 기간 중인 장기 공연(시작일 < 오늘)은 뺀다.
 *  - 날짜: 공연 일정(요일·회차)에 맞는 오늘 이후 첫 공연일(showDates — 공연 선택 시트와 같은 계산).
 *  - 대형 공연장(isBig — 기존 기준: 좌석 2,000석 이상)을 먼저 보고, 없으면 전체에서 가장 가까운 공연.
 *  - 고를 공연이 없으면 null(카드를 숨긴다).
 */
export function pickUpcoming(shows: UpcomingShow[], today: string, isBig: (venue?: string) => boolean): Upcoming | null {
  const seen = new Set<string>();
  const cands = shows
    .filter((s) => !seen.has(s.id) && seen.add(s.id) && s.startDate >= today)
    .map((s) => ({ show: s, date: showDates(s, today, 1)[0] }))
    .filter((c): c is { show: UpcomingShow; date: string } => !!c.date)
    .sort((a, b) => a.date.localeCompare(b.date));
  const pick = cands.find((c) => isBig(c.show.venue)) ?? cands[0];
  return pick ? { ...pick, days: daysBetween(today, pick.date) } : null;
}
