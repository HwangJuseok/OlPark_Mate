import "server-only";
import { XMLParser } from "fast-xml-parser";
import { fetchWithTimeout } from "./adapter";

/**
 * 문화데이터광장(api.kcisa.kr) 공통 호출기.
 * 확인된 사항(문화데이터광장 상세페이지 샘플코드): 요청 인자 serviceKey, numOfRows, pageNo / 응답 레코드 단위는 <item>.
 * 미확인 사항: 응답의 정확한 계층 구조(response/body/items 등). → 키 승인 전이므로 <item> 노드를 재귀 탐색하는 방식으로 구현.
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

function resultCode(node: unknown): string | null {
  if (!node || typeof node !== "object") return null;
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (k === "resultCode" && typeof v === "string") return v;
    const r = resultCode(v);
    if (r) return r;
  }
  return null;
}

export async function fetchKcisa(endpoint: string, opts: { numOfRows?: number; pageNo?: number; extra?: Record<string, string> } = {}) {
  const key = process.env.KCISA_API_KEY;
  if (!key) throw new Error("KCISA_API_KEY not set");
  const qs = new URLSearchParams({
    serviceKey: key,
    numOfRows: String(opts.numOfRows ?? 100),
    pageNo: String(opts.pageNo ?? 1),
    ...(opts.extra ?? {}),
  });
  const res = await fetchWithTimeout(`${endpoint}?${qs}`, { revalidate: 3600, timeoutMs: 8000 });
  const text = await res.text();
  if (text.trim().startsWith("{")) {
    const j = JSON.parse(text);
    if (j.http_status_code && j.http_status_code >= 400) throw new Error(j.message ?? `KCISA ${j.http_status_code}`);
    return findItems(j) ?? [];
  }
  const xml = parser.parse(text);
  const code = resultCode(xml);
  if (code && code !== "0000" && code !== "00") throw new Error(`KCISA resultCode ${code}`);
  return findItems(xml) ?? [];
}

/** "2025.01.01 ~ 2025.01.03" / "20250101~20250103" / "2025-01-01" 등에서 날짜 추출 */
export function parsePeriod(s?: string): { start?: string; end?: string } {
  if (!s) return {};
  const ds = [...s.matchAll(/(\d{4})[.\-/년 ]?\s?(\d{1,2})[.\-/월 ]?\s?(\d{1,2})/g)].map(
    (m) => `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`
  );
  return { start: ds[0], end: ds[1] ?? ds[0] };
}
