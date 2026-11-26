/**
 * 문화데이터광장(api.kcisa.kr) 대용량 수집 — 입출차(inout, API_CPM_008) / 연계(linked, API_CPM_009)
 * 확인된 요청 인자: serviceKey, numOfRows, pageNo  /  확인된 출력 필드: TITLE, URL, LOCAL_ID, ISSUED_DATE, DESCRIPTION, (SUB_DESCRIPTION), COLLECTED_DATE, REG_DT
 * 결과: data/raw/<key>.jsonl (레코드 원문 그대로, 한 줄에 하나) — build-exit-model.ts 가 읽는다.
 * 사용: KCISA_API_KEY=... npx tsx scripts/fetch-kcisa.ts inout linked
 */
import { createWriteStream, mkdirSync } from "node:fs";
import { XMLParser } from "fast-xml-parser";

const KEY = process.env.KCISA_API_KEY ?? "";
if (!KEY) {
  console.error("KCISA_API_KEY 가 필요합니다 (문화데이터광장 활용신청 후 발급)");
  process.exit(1);
}
const ENDPOINTS: Record<string, string> = {
  inout: "https://api.kcisa.kr/openapi/API_CPM_008/request",
  linked: "https://api.kcisa.kr/openapi/API_CPM_009/request",
};
const parser = new XMLParser({ ignoreAttributes: true, parseTagValue: false });
function items(node: unknown): Record<string, string>[] {
  if (!node || typeof node !== "object") return [];
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (k === "item") return (Array.isArray(v) ? v : [v]) as Record<string, string>[];
    const f = items(v);
    if (f.length) return f;
  }
  return [];
}

async function main() {
mkdirSync("data/raw", { recursive: true });
const ROWS = 1000;
for (const key of process.argv.slice(2)) {
  const url = ENDPOINTS[key];
  if (!url) continue;
  const out = createWriteStream(`data/raw/${key}.jsonl`);
  let page = 1;
  let total = 0;
  for (;;) {
    const qs = new URLSearchParams({ serviceKey: KEY, numOfRows: String(ROWS), pageNo: String(page) });
    let text = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await fetch(`${url}?${qs}`, { headers: { Accept: "application/json" } });
        text = await r.text();
        if (r.ok) break;
      } catch {
        /* retry */
      }
      await new Promise((res) => setTimeout(res, 1500 * (attempt + 1)));
    }
    const recs = text.trim().startsWith("{") ? items(JSON.parse(text)) : items(parser.parse(text));
    if (!recs.length) break;
    for (const r of recs) out.write(JSON.stringify(r) + "\n");
    total += recs.length;
    if (page === 1) console.log(`${key}: 첫 레코드 예시 →`, JSON.stringify(recs[0]).slice(0, 400));
    if (page % 50 === 0) console.log(`${key}: ${total}건`);
    if (recs.length < ROWS) break;
    page++;
  }
  out.end();
  console.log(`${key}: 완료 ${total}건 → data/raw/${key}.jsonl`);
}
}
void main();
