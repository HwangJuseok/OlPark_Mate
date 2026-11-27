/**
 * API 실제 호출 점검 — 응답 형식·필드 확인용. 키 값은 절대 출력하지 않는다(모든 출력에서 마스킹).
 * 사용: npx tsx --env-file=.env scripts/probe-apis.ts <outfile> [group]
 */
import { writeFileSync } from "node:fs";

import { redact } from "./lib/redact";

const KCISA: Record<string, string[]> = {
  rentals: ["https://api.kcisa.kr/openapi/service/rest/meta12/getKSCD0803"],
  linked: ["https://api.kcisa.kr/openapi/API_CPM_009/request"],
  lostItems: ["https://api.kcisa.kr/openapi/service/rest/meta/KSClost"],
  library: ["https://api.kcisa.kr/openapi/service/rest/meta2018/getKSCD0820181"],
  roses: ["https://api.kcisa.kr/openapi/service/rest/meta13/getKSCD0801", "https://api.kcisa.kr/openapi/service/rest/meta/KSCrose"],
  operations: ["https://api.kcisa.kr/openapi/service/rest/meta12/getKSCD0801"],
  sportsCenter: ["https://api.kcisa.kr/openapi/service/rest/meta/KSCless"],
  events: ["https://api.kcisa.kr/openapi/service/rest/meta/KSCperf"],
  ecoGallery: ["https://api.kcisa.kr/openapi/service/rest/meta/KSCseng"],
  skating: ["https://api.kcisa.kr/openapi/service/rest/meta/KSCskat"],
  photoGallery: ["https://api.kcisa.kr/openapi/service/rest/meta/KSCphot"],
  pool: ["https://api.kcisa.kr/openapi/service/rest/meta/KSCswno"],
  soccer: ["https://api.kcisa.kr/openapi/service/rest/meta/KSCsocc"],
  notices: ["https://api.kcisa.kr/openapi/service/rest/meta/KSCnoti"],
  news: ["https://api.kcisa.kr/openapi/service/rest/meta/KSCopno"],
};

async function get(url: string, headers: Record<string, string> = {}) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
    const text = await r.text();
    return { status: r.status, ms: Date.now() - t0, ctype: r.headers.get("content-type") ?? "", text };
  } catch (e) {
    return { status: 0, ms: Date.now() - t0, ctype: "", text: `ERR ${e instanceof Error ? e.message : e}` };
  }
}

async function main() {
  const out: string[] = [];
  const group = process.argv[3] ?? "all";
  if (group === "all" || group === "kcisa") {
    for (const [key, urls] of Object.entries(KCISA)) {
      const k = process.env[`KCISA_KEY_${key.toUpperCase()}`] ?? process.env.KCISA_API_KEY;
      if (!k) {
        out.push(`## ${key}: NO KEY`);
        continue;
      }
      for (const u of urls) {
        for (const accept of ["application/json", ""]) {
          const qs = `serviceKey=${encodeURIComponent(k)}&numOfRows=2&pageNo=1`;
          const r = await get(`${u}?${qs}`, accept ? { Accept: accept } : {});
          out.push(`## ${key} ${u} accept=${accept || "-"} → ${r.status} ${r.ms}ms ${r.ctype}\n${redact(r.text).slice(0, 1600)}\n`);
        }
      }
    }
  }
  if (group === "all" || group === "parking") {
    const k = process.env.KSPONCO_PARKING_API_KEY ?? "";
    for (const name of ["apiKey", "ApiKey", "apikey"]) {
      const r = await get(`https://www.ksponco.or.kr/online/main/parkingorsApi.do?${name}=${encodeURIComponent(k)}`);
      out.push(`## parking param=${name} → ${r.status} ${r.ms}ms ${r.ctype}\n${redact(r.text).slice(0, 400)}\n`);
    }
    const r = await get(`https://www.ksponco.or.kr/online/main/parkingorsApi.do?apiKey=WRONGKEY`);
    out.push(`## parking wrong key → ${r.status} ${r.ctype}\n${redact(r.text).slice(0, 300)}\n`);
  }
  writeFileSync(process.argv[2], redact(out.join("\n")), "utf8");
}
if (process.argv[2]) void main();
