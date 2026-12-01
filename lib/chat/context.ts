/**
 * AI 도우미에 넘기는 사용자 맥락(2026-12-01). 브라우저가 요청마다 보내고, 서버는 그 요청에만 쓴다 — 저장·로그·응답 캐시하지 않는다.
 *  - loc: 사용자가 '내 위치로 찾기'를 눌러 허락했을 때만(브라우저 geolocation)
 *  - stepFree: 계단 없는 길 설정(홈 스위치와 같은 값)
 *  - myShow: 이 브라우저에 저장한 '내 공연'(공연장·날짜·시작 시각)
 */
export interface ChatContext {
  loc?: { lat: number; lon: number };
  stepFree?: boolean;
  myShow?: { title: string; venue?: string; venueName?: string; date: string; start?: string };
}

const str = (v: unknown, max = 120) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);

/** 요청 본문의 context 를 검증해 안전한 값만 남긴다(숫자 범위·문자 길이·날짜 형식) */
export function sanitizeContext(x: unknown): ChatContext {
  if (!x || typeof x !== "object") return {};
  const o = x as Record<string, unknown>;
  const out: ChatContext = {};
  const loc = o.loc as Record<string, unknown> | undefined;
  if (loc && typeof loc.lat === "number" && typeof loc.lon === "number" && Number.isFinite(loc.lat) && Number.isFinite(loc.lon) && loc.lat > 33 && loc.lat < 39 && loc.lon > 124 && loc.lon < 132)
    out.loc = { lat: +loc.lat.toFixed(6), lon: +loc.lon.toFixed(6) };
  if (o.stepFree === true) out.stepFree = true;
  const s = o.myShow as Record<string, unknown> | undefined;
  const date = str(s?.date, 10);
  const title = str(s?.title);
  if (s && title && date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const venue = str(s.venue, 20);
    const start = str(s.start, 5);
    out.myShow = { title, date, ...(venue && /^[a-z0-9]+$/.test(venue) ? { venue } : {}), ...(str(s.venueName) ? { venueName: str(s.venueName) } : {}), ...(start && /^\d{2}:\d{2}$/.test(start) ? { start } : {}) };
  }
  return out;
}

export const hasContext = (c: ChatContext) => !!(c.loc || c.myShow || c.stepFree);

/** LLM 에게 주는 맥락 설명(좌표는 넣지 않는다 — 도구를 부를 때 서버가 채운다) */
export function contextNote(c: ChatContext): string {
  const parts: string[] = [];
  if (c.myShow)
    parts.push(
      `saved_show="${c.myShow.title}" at ${c.myShow.venueName ?? c.myShow.venue ?? "?"}${c.myShow.venue ? ` (venue id ${c.myShow.venue})` : ""} on ${c.myShow.date}${c.myShow.start ? `, starts ${c.myShow.start}` : ""}. If the user asks about "the show", leaving or exit wait, parking or getting home without naming another show, use this show's venue and date (event_date) and do not ask again.`,
    );
  if (c.loc) parts.push("location=shared by the user for this question. find_facilities uses it automatically and returns the nearest places with walking distance and time; never state coordinates.");
  if (c.stepFree) parts.push("step_free=on: prefer step-free routes (find_facilities and station access use step-free paths).");
  return parts.length ? ` [user context] ${parts.join(" ")}` : "";
}

/** 도구 입력에 맥락을 채운다(사용자가 명시한 값은 그대로) */
export function withContext(tool: string, input: Record<string, unknown>, c: ChatContext): Record<string, unknown> {
  if (tool === "find_facilities")
    return {
      ...input,
      ...(c.loc && input.from_lat === undefined ? { from_lat: c.loc.lat, from_lon: c.loc.lon } : {}),
      ...(c.myShow?.venue && input.venue === undefined ? { venue: c.myShow.venue } : {}),
      ...(c.stepFree && input.step_free === undefined ? { step_free: true } : {}),
    };
  if ((tool === "predict_exit_wait" || tool === "plan_trip_home") && c.myShow?.venue && (input.venue === undefined || input.venue === "kspodome") && input.event_date === undefined)
    return { ...input, venue: c.myShow.venue, event_date: c.myShow.date };
  return input;
}
