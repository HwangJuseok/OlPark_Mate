/**
 * HTML 엔티티 풀기(F-12, D-082) — 원천 데이터의 제목·본문에 "고객센터&gt;유실물센터", "&lt;공연명&gt;", "&#x27;", "&quot;" 가
 * 그대로 들어 있어 화면·도구 응답·챗봇 답에 기호가 보였다(2026-12-01 저장본 조사: 공연정보·영문 공연정보·대관정보·FAQ·스포츠센터 이벤트).
 * 어댑터가 데이터를 내보내는 한 곳(lib/data/adapter.ts)에서 모든 문자열 필드에 적용한다 — 저장본 파일(보호 목록 포함)은 바꾸지 않는다.
 * 태그를 지우는 일은 하지 않는다(본문 정리는 lib/data/kcisa.ts 의 htmlToText). 풀린 "<…>" 는 화면에서 글자로만 그려진다(React 가 이스케이프).
 */
const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  middot: "·",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  ndash: "–",
  mdash: "—",
  bull: "•",
  deg: "°",
  times: "×",
  rarr: "→",
  larr: "←",
  tilde: "~",
};
const ENTITY = /&(#x[0-9a-fA-F]{1,6}|#\d{1,7}|[a-zA-Z]{2,8});/g;

function once(s: string) {
  return s.replace(ENTITY, (m, body: string) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : Number(body.slice(1));
      // 제어 문자·범위 밖 값은 그대로 둔다
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : m;
    }
    return NAMED[body.toLowerCase()] ?? m;
  });
}

/** 문자열의 HTML 엔티티를 글자로 바꾼다. 두 번 인코딩된 것(&amp;gt;)까지 풀도록 최대 두 번 돈다. 모르는 이름은 그대로 둔다 */
export function decodeEntities(s: string): string {
  if (!s.includes("&")) return s;
  const a = once(s);
  return a === s || !a.includes("&") ? a : once(a);
}

/** 값 안의 모든 문자열에 decodeEntities 적용(배열·객체 재귀). 바뀐 것이 없으면 같은 참조를 돌려준다 */
export function deepDecodeEntities<T>(v: T): T {
  if (typeof v === "string") return decodeEntities(v) as unknown as T;
  if (Array.isArray(v)) {
    let changed = false;
    const out = v.map((x) => {
      const y = deepDecodeEntities(x);
      if (y !== x) changed = true;
      return y;
    });
    return (changed ? out : v) as unknown as T;
  }
  if (v && typeof v === "object") {
    let changed = false;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      const y = deepDecodeEntities(x);
      if (y !== x) changed = true;
      out[k] = y;
    }
    return (changed ? out : v) as T;
  }
  return v;
}
