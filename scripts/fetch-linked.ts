/**
 * 연계 데이터(linked) 전량 수집 — api.kcisa.kr/openapi/API_CPM_009/request
 * 확인: 요청 serviceKey·numOfRows·pageNo / 응답 response.body.{totalCount,items.item[]} / 필드 TITLE, URL, LOCAL_ID, ISSUED_DATE, DESCRIPTION, COLLECTED_DATE, REG_DT
 * 확인: 호출 제한 "1 requests per 5 seconds"(429) → 6초 간격.
 * 확인: **JSON 응답(Accept: application/json)에서는 DESCRIPTION(CDATA)이 전부 null** → 반드시 XML 로 받는다.
 * 키: KCISA_KEY_LINKED → 없으면 KCISA_API_KEY. 키는 출력하지 않는다.
 * 결과: data/raw/linked.jsonl (원문, git 제외)
 * 사용: npx tsx --env-file=.env scripts/fetch-linked.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { XMLParser } from "fast-xml-parser";

const parser = new XMLParser({ ignoreAttributes: true, parseTagValue: false, trimValues: false });

const URL_ = "https://api.kcisa.kr/openapi/API_CPM_009/request";
const ROWS = 1000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function page(key: string, pageNo: number) {
  const qs = `serviceKey=${encodeURIComponent(key)}&numOfRows=${ROWS}&pageNo=${pageNo}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(`${URL_}?${qs}`, { signal: AbortSignal.timeout(60000) }).catch(() => null);
    if (r?.status === 429 || !r) {
      await sleep(7000);
      continue;
    }
    const text = await r.text();
    const j = text.trim().startsWith("{") ? JSON.parse(text) : parser.parse(text);
    const code = String(j?.response?.header?.resultCode ?? "");
    if (code !== "0000") throw new Error(`resultCode ${code || r.status} ${j?.response?.header?.resultMsg ?? j?.message ?? ""}`);
    const body = j.response.body;
    const items = body.items?.item ?? [];
    return { total: Number(body.totalCount), items: (Array.isArray(items) ? items : [items]) as Record<string, string | null>[] };
  }
  throw new Error(`page ${pageNo} failed after retries`);
}

async function main() {
  const key = process.env.KCISA_KEY_LINKED || process.env.KCISA_API_KEY;
  if (!key) throw new Error("KCISA_KEY_LINKED (또는 KCISA_API_KEY) 없음");
  const all: Record<string, string | null>[] = [];
  let total = Infinity;
  for (let p = 1; all.length < total; p++) {
    const r = await page(key, p);
    total = r.total;
    all.push(...r.items);
    console.log(`page ${p}: +${r.items.length} (${all.length}/${total})`);
    if (!r.items.length) break;
    await sleep(6000);
  }
  mkdirSync("data/raw", { recursive: true });
  writeFileSync("data/raw/linked.jsonl", all.map((x) => JSON.stringify(x)).join("\n") + "\n");
  console.log(`saved ${all.length} → data/raw/linked.jsonl`);
}
void main();
