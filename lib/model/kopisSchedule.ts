/**
 * KOPIS 공연 일정 문구(dtguidance) → 그 날짜의 시작 시각들.
 * 실제 문구 예(2025 올림픽공원 127건에서 확인):
 *   "금요일(19:30), 토요일 ~ 일요일(15:00,19:30)"
 *   "화요일 ~ 금요일(11:00,14:00), 토요일(11:00,14:00,16:30), 일요일(11:00,14:00), HOL(14:00,16:30)"
 *   "일요일(18:00)"
 * 규칙: '요일(시각,…)' 또는 '요일 ~ 요일(시각,…)' 를 쉼표로 이어 씀. HOL = 공휴일(있으면 공휴일엔 이것을 우선).
 */
import { isHoliday, weekday } from "@/lib/time";

const DAY: Record<string, number> = { 일요일: 0, 월요일: 1, 화요일: 2, 수요일: 3, 목요일: 4, 금요일: 5, 토요일: 6 };

export interface ScheduleRule {
  days: number[] | "HOL";
  times: string[]; // "HH:MM"
}

export function parseSchedule(text: string | undefined): ScheduleRule[] {
  if (!text) return [];
  const rules: ScheduleRule[] = [];
  for (const m of text.matchAll(/(HOL|[월화수목금토일]요일)(?:\s*~\s*([월화수목금토일]요일))?\s*\(([^)]*)\)/g)) {
    const times = (m[3].match(/\d{1,2}:\d{2}/g) ?? []).map((t) => t.padStart(5, "0"));
    if (!times.length) continue;
    if (m[1] === "HOL") {
      rules.push({ days: "HOL", times });
      continue;
    }
    const a = DAY[m[1]];
    const b = m[2] ? DAY[m[2]] : a;
    const days: number[] = [];
    for (let d = a; ; d = (d + 1) % 7) {
      days.push(d);
      if (d === b || days.length > 7) break;
    }
    rules.push({ days, times });
  }
  return rules;
}

/** 그 날짜(YYYY-MM-DD)의 시작 시각들 — 공휴일이고 HOL 규칙이 있으면 HOL, 아니면 요일 규칙 */
export function startTimesOn(text: string | undefined, date: string): string[] {
  const rules = parseSchedule(text);
  if (isHoliday(date)) {
    const hol = rules.find((r) => r.days === "HOL");
    if (hol) return hol.times;
  }
  const wd = weekday(date);
  return [...new Set(rules.filter((r) => r.days !== "HOL" && r.days.includes(wd)).flatMap((r) => r.times))].sort();
}
