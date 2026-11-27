/**
 * 올림픽공원 입출차 정보(data.go.kr 15138735, odcloud) 전량 수집 → data/raw/inout.csv (git 제외)
 * 실제 호출 확인: 필드 입차일, 입차일시("2024-07-01 19:45"), 출차일시 / totalCount 215,528 (버전 20240731)
 * 키: DATA_GO_KR_KEY (값은 출력하지 않음). build-exit-model.ts 가 inout.csv 를 실데이터로 사용한다.
 * 사용: npx tsx --env-file=.env scripts/fetch-inout.ts
 */
import { createWriteStream, mkdirSync } from "node:fs";
import { resolveOdcloud } from "../lib/data/odcloudSpec";

const PK = "15138735";
const PER = 1000;

async function main() {
  const key = process.env.DATA_GO_KR_KEY;
  if (!key) throw new Error("DATA_GO_KR_KEY 없음");
  const spec = await resolveOdcloud(PK);
  mkdirSync("data/raw", { recursive: true });
  const out = createWriteStream("data/raw/inout.csv");
  out.write("입차일,입차일시,출차일시\n");
  let total = Infinity;
  let n = 0;
  for (let page = 1; n < total; page++) {
    let j: { totalCount: number; data: Record<string, string | null>[] } | null = null;
    for (let a = 0; a < 4 && !j; a++) {
      try {
        const r = await fetch(`https://api.odcloud.kr/api/${PK}/v1/${spec.uddi}?page=${page}&perPage=${PER}&serviceKey=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(60000) });
        if (r.status === 401) throw new Error("키오류(401)");
        if (r.ok) j = await r.json();
        else await new Promise((res) => setTimeout(res, 3000));
      } catch (e) {
        if (String(e).includes("401")) throw e;
        await new Promise((res) => setTimeout(res, 3000));
      }
    }
    if (!j) throw new Error(`page ${page} 실패`);
    total = j.totalCount;
    for (const r of j.data) out.write(`${r["입차일"] ?? ""},${r["입차일시"] ?? ""},${r["출차일시"] ?? ""}\n`);
    n += j.data.length;
    if (page % 20 === 0) console.log(`${n}/${total}`);
    if (!j.data.length) break;
  }
  out.end();
  console.log(`saved ${n} rows (${spec.summary}) → data/raw/inout.csv`);
}
void main();
