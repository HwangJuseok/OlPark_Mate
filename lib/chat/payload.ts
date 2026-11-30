/**
 * 도구 결과를 LLM 에 넘길 때의 간추림(F-08, D-082).
 * 전에는 JSON 문자열을 4,000자에서 잘랐다 → 공연 26건 가운데 앞의 몇 건만(그것도 중간에서 끊긴 JSON 으로) 넘어가
 * LLM 이 "일부만 표시돼 전체를 확인하지 못했다"고 얼버무리거나, 목록 뒤쪽에 있는 공연을 없다고 답했다.
 * 지금은 문자열을 자르지 않는다:
 *  1) 도구가 간추린 보기(ToolResult.llm)를 주면 그것을 쓴다(공연 목록·유실물처럼 긴 도구).
 *  2) 그 밖에는 답에 쓰이지 않는 필드(이미지·링크·좌표 등)를 빼고, 긴 배열은 앞 N개 + "나머지 몇 개(전체 몇 개)"를 적어
 *     늘 온전한 JSON 으로 넘긴다. 한도에 맞을 때까지 N 과 문자열 길이를 줄인다.
 * summary(요약문)와 sources(출처·모드)는 줄이지 않는다.
 */
export const TOOL_RESULT_CHARS = 8000;

/** 답 문장에 쓰이지 않는 필드(카드에는 전체 데이터가 그대로 간다) */
const DROP = new Set(["imageUrl", "url", "booking", "id", "lat", "lon", "hits", "fetchedAt", "observedAt", "generatedAt", "lotId", "rawTime", "thumb", "image", "link", "geometry"]);

function shrink(v: unknown, cap: number, strCap: number): unknown {
  if (typeof v === "string") return v.length > strCap ? `${v.slice(0, strCap)}…` : v;
  if (Array.isArray(v)) {
    const head = v.slice(0, cap).map((x) => shrink(x, cap, strCap));
    // 잘린 사실과 전체 개수를 함께 넘긴다 — LLM 이 "전체 N건 중 앞 M건"으로 정확히 말할 수 있게
    return v.length > cap ? [...head, { _omitted: v.length - cap, _total: v.length }] : head;
  }
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      if (DROP.has(k) || x === undefined || x === null) continue;
      out[k] = shrink(x, cap, strCap);
    }
    return out;
  }
  return v;
}

const STEPS: [number, number][] = [
  [60, 400],
  [40, 300],
  [25, 200],
  [15, 160],
  [10, 120],
  [6, 100],
  [4, 80],
  [2, 60],
];

/** { summary, sources, data } → LLM 에 넘길 JSON 문자열(늘 온전한 JSON, 한도 안). data 는 필요한 만큼만 간추린다 */
export function toolPayload(p: { summary: string; sources: unknown; data: unknown }, limit = TOOL_RESULT_CHARS): string {
  const head = { summary: p.summary, sources: p.sources };
  let out = "";
  for (const [cap, strCap] of STEPS) {
    out = JSON.stringify({ ...head, data: shrink(p.data, cap, strCap) });
    if (out.length <= limit) return out;
  }
  // 그래도 넘치면 데이터 없이 요약문만(요약문에는 답에 필요한 값이 들어 있다)
  return out.length <= limit * 1.5 ? out : JSON.stringify({ ...head, data: { _omitted: "data too large; answer from the summary" } });
}

/**
 * 답에 날짜·시각·수치 같은 '사실'이 들어 있는가 — 도구를 부르지 않은 답을 걸러 내는 데 쓴다(F-09).
 * 날짜(2026-12-05, 12월 5일, 12/5, Dec 5, 12月5日), 시각(19:00, 7시, 7 pm), 단위가 붙은 수(대·분·원·건·석·m·km·%, cars, min, won, 分, 台, 件, 元, 辆 …)
 */
const FACT =
  /\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\s*월\s*\d{1,2}\s*일|\d{1,2}\s*月\s*\d{1,2}\s*[日号號]|\b\d{1,2}\/\d{1,2}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b|\b\d{1,2}:\d{2}\b|\d{1,2}\s*시(?:\s|$|[^간])|\b\d{1,2}\s*(?:am|pm)\b|\d[\d,.]*\s*(?:대|분|원|건|석|면|명|개|%|km|m\b|cars?\b|min(?:ute)?s?\b|won\b|krw\b|seats?\b|分|台|件|元|辆|个|円|ウォン|韩元)/i;
export function looksFactual(text: string): boolean {
  return FACT.test(text);
}

/** 글자 구성으로 본 답의 언어(평가 스크립트의 판정과 같은 규칙) — 질문 언어와 다르면 한 번 다시 쓰게 한다(lib/chat/llm.ts) */
export function replyLang(t: string): "ko" | "en" | "ja" | "zh" {
  const c = (re: RegExp) => (t.match(re) ?? []).length;
  const kana = c(/[぀-ヿ]/g), hangul = c(/[가-힣]/g), han = c(/[一-鿿]/g), latin = c(/[A-Za-z]/g);
  if (kana >= 3) return "ja";
  if (hangul > latin && hangul >= han) return "ko";
  if (han > latin) return "zh";
  return "en";
}
