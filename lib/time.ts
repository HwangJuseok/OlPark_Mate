/** KST(Asia/Seoul) 기준 날짜 유틸 */
const KST_OFFSET = 9 * 3600 * 1000;

export function nowKST(): Date {
  // 재현 가능한 평가용(scripts/eval-chat.ts): OLPARK_NOW=2026-11-29T15:00:00+09:00 처럼 '지금'을 고정한다. 평소엔 비어 있다
  const fixed =
    typeof process !== "undefined" ? process.env.OLPARK_NOW : undefined;
  return new Date((fixed ? Date.parse(fixed) : Date.now()) + KST_OFFSET);
}

/** YYYY-MM-DD (KST) */
export function todayKST(): string {
  return nowKST().toISOString().slice(0, 10);
}

export function hourKST(): number {
  return nowKST().getUTCHours();
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/**
 * 공휴일(대체공휴일 포함) — 정부 발표 기준 수기 입력 (2025~2026). 2027년 이후는 docs/ops-plan.md 의 연례 갱신 항목.
 */
const HOLIDAYS = new Set([
  "2025-01-01",
  "2025-01-27",
  "2025-01-28",
  "2025-01-29",
  "2025-01-30",
  "2025-03-01",
  "2025-03-03",
  "2025-05-05",
  "2025-05-06",
  "2025-06-03",
  "2025-06-06",
  "2025-08-15",
  "2025-10-03",
  "2025-10-05",
  "2025-10-06",
  "2025-10-07",
  "2025-10-08",
  "2025-10-09",
  "2025-12-25",
  "2026-01-01",
  "2026-02-16",
  "2026-02-17",
  "2026-02-18",
  "2026-03-01",
  "2026-03-02",
  "2026-05-05",
  "2026-05-24",
  "2026-05-25",
  "2026-06-03",
  "2026-06-06",
  "2026-08-15",
  "2026-08-17",
  "2026-09-24",
  "2026-09-25",
  "2026-09-26",
  "2026-10-03",
  "2026-10-05",
  "2026-10-09",
  "2026-12-25",
]);

export function isHoliday(date: string) {
  return HOLIDAYS.has(date);
}

export function dayType(date: string): "weekday" | "weekend" {
  const w = weekday(date);
  return w === 0 || w === 6 || isHoliday(date) ? "weekend" : "weekday";
}

export function monthDays(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from(
    { length: n },
    (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`,
  );
}

export function season(
  date: string,
): "spring" | "summer" | "autumn" | "winter" {
  const m = Number(date.slice(5, 7));
  return m >= 3 && m <= 5
    ? "spring"
    : m >= 6 && m <= 8
      ? "summer"
      : m >= 9 && m <= 11
        ? "autumn"
        : "winter";
}
