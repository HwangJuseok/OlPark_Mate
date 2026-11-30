import "server-only";
import { XMLParser } from "fast-xml-parser";
import { ApiError, kcisaKey } from "./keys";
import { FOREGROUND_TIMEOUT_MS, isBackground } from "./adapter";

/**
 * 문화데이터광장(api.kcisa.kr) 공통 호출기 — 실제 호출로 확인한 사항
 *  - 요청: serviceKey, numOfRows, pageNo (키는 API마다 다름 → KCISA_KEY_<KEY>, 없으면 KCISA_API_KEY)
 *  - 응답: response.header.resultCode(0000 정상) · response.body.{totalCount, numOfRows, pageNo, items.item[]}
 *  - **JSON(Accept: application/json) 응답은 CDATA 필드(DESCRIPTION 등)를 null 로 떨어뜨림** → XML 로 받는다
 *  - 오류: 401 Unauthorized(키 불일치) · 429 "1 requests per 5 seconds"(연계 데이터) · 504(유실물, 간헐)
 *  - 문서상 결과코드: 0000 정상 / F2013 서비스 주소 호출 실패 / 9999 서비스 점검중
 */
const parser = new XMLParser({ ignoreAttributes: true, parseTagValue: false, trimValues: true });

export type KcisaRecord = Record<string, string | undefined>;

function findItems(node: unknown): KcisaRecord[] | null {
  if (!node || typeof node !== "object") return null;
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (k === "item") {
      const arr = Array.isArray(v) ? v : [v];
      return arr.filter((x) => x && typeof x === "object") as KcisaRecord[];
    }
    const found = findItems(v);
    if (found) return found;
  }
  return null;
}

export interface KcisaPage {
  items: KcisaRecord[];
  totalCount: number;
}

export interface KcisaOpts {
  numOfRows?: number;
  pageNo?: number;
  /**
   * 검색어 인자(공연정보(통합) API_CCA_144 의 keyword = 연계기관명). 명세: numOfRows·pageNo 외 조건이 있으면 빈 값이라도 &keyword= 를 넣어 호출.
   * undefined 면 보내지 않고, 빈 문자열이면 "&keyword=" 로 보낸다(D-083).
   */
  keyword?: string;
  revalidate?: number;
  timeoutMs?: number;
  xml?: boolean;
  noStore?: boolean;
}

/** 요청 쿼리 문자열(키 포함 — 로그·오류 메시지에 넣지 않는다) */
export function kcisaQuery(key: string, opts: Pick<KcisaOpts, "numOfRows" | "pageNo" | "keyword"> = {}): string {
  const base = `serviceKey=${encodeURIComponent(key)}&numOfRows=${opts.numOfRows ?? 100}&pageNo=${opts.pageNo ?? 1}`;
  return opts.keyword === undefined ? base : `${base}&keyword=${encodeURIComponent(opts.keyword)}`;
}

export async function fetchKcisaPage(datasetKey: string, endpoint: string, opts: KcisaOpts = {}): Promise<KcisaPage> {
  const key = kcisaKey(datasetKey);
  if (!key) throw new ApiError("no-key", "키 없음");
  const qs = kcisaQuery(key, opts);
  for (let attempt = 0; attempt < 3; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${endpoint}?${qs}`, {
        // 기본값: 저장본을 먼저 주는 배경 어댑터는 변경 전과 같은 12초(실시간 갱신이 늘 실패해 file 로 굳지 않게), 화면이 기다리는 어댑터는 2.5초(D-073)
        signal: AbortSignal.timeout(opts.timeoutMs ?? (isBackground(datasetKey) ? 12000 : FOREGROUND_TIMEOUT_MS)),
        headers: opts.xml ? { Accept: "application/xml" } : undefined, // API_CCA_* 는 Accept 로 XML 을 명시해야 전 필드가 온다
        // 큰 페이지(1000건)는 2MB 를 넘어 Next 데이터 캐시에 못 들어가고, 그때 Next 가 키가 든 전체 URL 을 경고 로그로 남긴다(실측)
        // → 큰 페이지는 Next 캐시를 쓰지 않는다(어댑터 메모리 캐시·저장본으로 충분)
        // noStore: 응답이 2MB 를 넘는 것이 확인된 데이터(스포츠센터 공지 50건 = 35.6MB, 본문에 이미지 내장, 2026-11-30 실측)도 같은 이유로 Next 캐시를 쓰지 않는다(D-077)
        ...((opts.numOfRows ?? 100) >= 500 || opts.noStore ? { cache: "no-store" as const } : { next: { revalidate: opts.revalidate ?? 3600 } }),
      } as RequestInit);
    } catch {
      throw new ApiError("no-response", "응답 없음(타임아웃)");
    }
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 5500));
      continue;
    }
    if (res.status === 401 || res.status === 403) throw new ApiError("key-error", `키오류(HTTP ${res.status})`);
    if (res.status >= 500) {
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 1000)); // 게이트웨이 504 가 간헐적으로 발생(실측) → 최대 2회 재시도
        continue;
      }
      throw new ApiError("no-response", `응답 없음(HTTP ${res.status})`);
    }
    const text = await res.text();
    const doc = text.trim().startsWith("{") ? JSON.parse(text) : parser.parse(text);
    if (doc?.http_status_code >= 400) throw new ApiError(doc.http_status_code === 401 ? "key-error" : "bad-response", String(doc.message));
    const code = String(doc?.response?.header?.resultCode ?? "");
    if (code === "9999") throw new ApiError("maintenance", "서비스 점검중(9999)");
    if (code === "F2013") throw new ApiError("no-response", "서비스 주소 호출 실패(F2013)");
    if (code && code !== "0000" && code !== "00") throw new ApiError("bad-response", `resultCode ${code}`);
    return { items: findItems(doc) ?? [], totalCount: Number(doc?.response?.body?.totalCount ?? 0) };
  }
  throw new ApiError("rate-limit", "호출 제한(429)");
}

/** 하위 호환: 항목만 */
export async function fetchKcisa(datasetKey: string, endpoint: string, opts: { numOfRows?: number; pageNo?: number; timeoutMs?: number; noStore?: boolean } = {}) {
  return (await fetchKcisaPage(datasetKey, endpoint, opts)).items;
}

/**
 * 본문의 첫 이미지와 대체 글(alt). 수영장·스포츠센터 공지 상당수는 본문이 글 없이 이미지 한 장이다
 * (예: <img alt="한파" src="/html/a1/img/2024….jpg">, 2026-11-28 실측). 상대 경로는 한국체육산업개발 누리집(www.ksponco.or.kr)에서 열린다.
 * 옛 경로(/utl/web/imageSrc.do, /jsp/upload_files)는 지금 404 라 쓰지 않는다.
 */
export function bodyImage(s?: string): { src?: string; alt?: string } {
  const h = (s ?? "")
    .replace(/<DQ>/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
  const tag = h.match(/<img\s[^>]*>/i)?.[0];
  if (!tag) return {};
  const attr = (n: string) => tag.match(new RegExp(`\\s${n}\\s*=\\s*["']([^"']*)["']`, "i"))?.[1]?.trim();
  const raw = attr("src");
  let src: string | undefined;
  if (raw && /^https:\/\//.test(raw)) src = raw;
  else if (raw && /^\/(html|attachFiles|upload)\//.test(raw)) src = `https://www.ksponco.or.kr${raw}`;
  return { src, alt: attr("alt") || undefined };
}

/** HTML 본문 → 텍스트 (문화데이터광장 일부 응답은 큰따옴표를 <DQ> 로 치환해 보냄) */
export function htmlToText(s?: string) {
  return (s ?? "")
    .replace(/<DQ>/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/<!--[\s\S]*?-->/g, " ")
    // 영문 태그만 지운다: 제목의 "&lt;신규사업 아이디어 공모&gt;" 같은 꺾쇠 속 한글은 남긴다(분당 공지에서 제목이 잘리던 문제)
    .replace(/<\/?[a-zA-Z][^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&middot;/g, "·")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&[a-z]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** "2025.01.01 ~ 2025.01.03" / "20250101~20250103" / "2025-01-01" / "2025년 1월 3일" 등에서 날짜 추출 */
export function parsePeriod(s?: string): { start?: string; end?: string } {
  if (!s) return {};
  const ds = [...s.matchAll(/(20\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/g)].map((m) => `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`);
  const compact = [...s.matchAll(/\b(20\d{2})(\d{2})(\d{2})\b/g)].map((m) => `${m[1]}-${m[2]}-${m[3]}`);
  const all = [...ds, ...compact];
  return { start: all[0], end: all[1] ?? all[0] };
}
