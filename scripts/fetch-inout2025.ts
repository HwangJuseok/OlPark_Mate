/**
 * 2025 입출차정보(전체구역) 전량 수집 — api.kcisa.kr/openapi/API_CPM_008/request (KCISA_KEY_INOUT2025)
 * 실제 호출 확인(2026-11-27): totalCount 2,411,225 / numOfRows 5000 가능(약 0.9초) / 호출 제한 5초당 1회(429)
 *   DESCRIPTION "입구:동2문입구#1, 입차시간:2025-08-24 13:48:38, 출구:동2문출구#1, 출차시간:2025-08-24 17:21:57"
 *   SUB_DESCRIPTION "출차시간: …" / LOCAL_ID "B050-1872898" / 레코드가 날짜순이 아님
 * 결과: data/raw/inout2025.csv (입차일,입차일시,출차일시,입구,출구) — git 제외. 중단 시 같은 명령으로 이어받음(_progress 파일).
 * 사용: npx tsx --env-file=.env scripts/fetch-inout2025.ts
 */
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const URL_ = "https://api.kcisa.kr/openapi/API_CPM_008/request";
const ROWS = 5000;
const OUT = "data/raw/inout2025.csv";
const PROG = "data/raw/inout2025._progress";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pick = (s: string, label: string) => s.match(new RegExp(`${label}\\s*:\\s*([^,]+)`))?.[1]?.trim() ?? "";

async function main() {
  const key = process.env.KCISA_KEY_INOUT2025 || process.env.KCISA_KEY_INOUT || process.env.KCISA_API_KEY;
  if (!key) throw new Error("KCISA_KEY_INOUT2025 없음");
  let page = existsSync(PROG) ? Number(readFileSync(PROG, "utf8")) + 1 : 1;
  if (page === 1) writeFileSync(OUT, "입차일,입차일시,출차일시,입구,출구\n");
  rmSync("data/raw/inout2025._done", { force: true }); // 수집 중엔 미완료 → 모델은 2024-07 파일 사용
  let total = Infinity;
  let last = 0;
  while ((page - 1) * ROWS < total) {
    const wait = 6500 - (Date.now() - last);
    if (wait > 0) await sleep(wait);
    last = Date.now();
    let text = "";
    try {
      const r = await fetch(`${URL_}?serviceKey=${encodeURIComponent(key)}&numOfRows=${ROWS}&pageNo=${page}`, { signal: AbortSignal.timeout(120000) });
      text = await r.text();
      if (r.status === 429 || r.status >= 500) {
        await sleep(8000);
        continue;
      }
      if (r.status === 401) throw new Error("키오류(401)");
    } catch (e) {
      if (String(e).includes("401")) throw e;
      await sleep(10000);
      continue;
    }
    total = Number(text.match(/<totalCount>(\d+)<\/totalCount>/)?.[1] ?? total);
    const items = text.match(/<item>[\s\S]*?<\/item>/g) ?? [];
    if (!items.length) break;
    const lines = items.map((it) => {
      const d = it.match(/<DESCRIPTION>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/DESCRIPTION>/)?.[1] ?? "";
      const ein = pick(d, "입차시간");
      const eout = pick(d, "출차시간") || pick(it.match(/<SUB_DESCRIPTION>([\s\S]*?)<\/SUB_DESCRIPTION>/)?.[1] ?? "", "출차시간");
      return `${ein.slice(0, 10)},${ein},${eout},${pick(d, "입구")},${pick(d, "출구")}`;
    });
    appendFileSync(OUT, lines.join("\n") + "\n");
    writeFileSync(PROG, String(page));
    if (page % 20 === 0) console.log(`page ${page}: ${Math.min(page * ROWS, total)}/${total}`);
    page++;
  }
  writeFileSync("data/raw/inout2025._done", new Date().toISOString());
  console.log(`done: ${OUT}`);
}
void main();
