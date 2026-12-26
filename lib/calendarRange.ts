import { isRealMonth } from "@/lib/tools/args";

/**
 * 캘린더 화면이 여는 달의 범위: 이번 달(KST) 기준 앞뒤 12개월.
 * 전에는 이전·다음 달 링크에 끝이 없어 수집 봇이 하루 약 4,700번 따라가며 무료 CPU 한도(월 4시간)를 넘겼다(2026-12-27).
 */
export const CALENDAR_MONTHS = 12;

export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/**
 * 주소의 month·day 를 화면이 쓸 값으로 바꾼다.
 * - month: 형식이 틀리거나 없는 달이면 이번 달, 범위 밖이면 null(없는 페이지)
 * - day: 표시 중인 달의 날짜가 아니면 버린다
 * - prev·next: 범위 끝이면 null(링크 없음)
 */
export function resolveCalendar(sp: { month?: string | string[]; day?: string | string[] }, today: string) {
  const current = today.slice(0, 7);
  const month = typeof sp.month === "string" && isRealMonth(sp.month) ? sp.month : current;
  const min = shiftMonth(current, -CALENDAR_MONTHS);
  const max = shiftMonth(current, CALENDAR_MONTHS);
  if (month < min || month > max) return null; // YYYY-MM 은 문자열 비교가 곧 시간 순서
  return {
    month,
    day: typeof sp.day === "string" && sp.day.startsWith(`${month}-`) ? sp.day : undefined,
    prev: month > min ? shiftMonth(month, -1) : null,
    next: month < max ? shiftMonth(month, 1) : null,
  };
}
