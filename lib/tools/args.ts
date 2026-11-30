import { z } from "zod";

/**
 * 도구 공통 인자 검증(최종 점검 2-3). 날짜·월은 문자열 그대로 받되 **실제 달력에 있는 값**만 통과시킨다.
 * 전에는 검증이 없어 "2026-13-45" 는 내부 예외("Invalid time value")로, "2026-13"·"12월" 은 엉뚱한 날짜가 든 답으로 나갔다.
 * refine 은 JSON Schema(MCP tools/list)에 나타나지 않으므로 도구 스키마는 그대로다.
 */
export function isRealDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
export const isRealMonth = (s: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

export const DateArg = z.string().refine(isRealDate, { message: "date must be a real calendar date in YYYY-MM-DD format (예: 2026-12-05)" });
export const MonthArg = z.string().refine(isRealMonth, { message: "month must be in YYYY-MM format (예: 2026-12)" });
