/** 각 KCISA API 원문 일부 + totalCount 확인 (키 마스킹). 사용: npx tsx --env-file=.env scripts/probe-detail.ts <outfile> */
import { writeFileSync } from "node:fs";
import { redact } from "./lib/redact";

const LIST: [string, string, number][] = [
  ["linked", "https://api.kcisa.kr/openapi/API_CPM_009/request", 40],
  ["rentals", "https://api.kcisa.kr/openapi/service/rest/meta12/getKSCD0803", 3],
  ["events", "https://api.kcisa.kr/openapi/service/rest/meta/KSCperf", 2],
  ["operations", "https://api.kcisa.kr/openapi/service/rest/meta12/getKSCD0801", 6],
  ["lostItems", "https://api.kcisa.kr/openapi/service/rest/meta/KSClost", 3],
  ["ecoGallery", "https://api.kcisa.kr/openapi/service/rest/meta/KSCseng", 2],
];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const out: string[] = [];
  for (const [key, url, n] of LIST) {
    const k = process.env[`KCISA_KEY_${key.toUpperCase()}`] ?? "";
    const qs = `serviceKey=${encodeURIComponent(k)}&numOfRows=${n}&pageNo=1`;
    try {
      const r = await fetch(`${url}?${qs}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(40000) });
      const t = await r.text();
      let summary = "";
      try {
        const j = JSON.parse(t);
        const body = j?.response?.body ?? {};
        const items = body?.items?.item ?? [];
        summary = `totalCount=${body.totalCount} numOfRows=${body.numOfRows} pageNo=${body.pageNo} items=${Array.isArray(items) ? items.length : typeof items}\nFIELDS=${Object.keys((Array.isArray(items) ? items[0] : items) ?? {}).join(",")}\n` + (Array.isArray(items) ? items : [items]).map((x: unknown) => JSON.stringify(x)).join("\n");
      } catch {
        summary = t.slice(0, 600);
      }
      out.push(`## ${key} → ${r.status}\n${summary}\n`);
    } catch (e) {
      out.push(`## ${key} → ERR ${e instanceof Error ? e.message : e}\n`);
    }
    await sleep(6000);
  }
  writeFileSync(process.argv[2], redact(out.join("\n")), "utf8");
}
void main();
