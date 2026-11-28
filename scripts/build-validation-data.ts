/**
 * 검증용 최소 가공본 만들기 — 원본(행 단위 입출차 2,411,225건, 저장소에 없음)에서 집계본만 만든다.
 *  - data/validation/occ10-2025.csv : 10분 칸 경계 시각별 재차(세 구역 동2·남2·북2 / 전체 입구)
 *  - data/validation/entries-hourly-2025.csv : 시간별 입차 수(전체 입구)
 *  - data/validation/meta.json : 원본 행 수·집계에 쓴 차량 수·원본 sha256·출처·이용허락
 * 사용: npx tsx scripts/build-validation-data.ts   (data/raw/inout2025.csv 필요)
 * 원본이 없으면 scripts/_occ3.ts 가 이 집계본을 읽는다(npm run validate:all 이 깨끗한 클론에서 돈다).
 */
import { createHash } from "node:crypto";
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { buildOcc3, RAW_INOUT2025 } from "./_occ3";

async function main() {
  const three = await buildOcc3(RAW_INOUT2025, undefined, { forceRaw: true });
  const all = await buildOcc3(RAW_INOUT2025, null, { forceRaw: true });
  const entries = new Map<string, number>();
  let rows = 0;
  const rl = createInterface({ input: createReadStream(RAW_INOUT2025, "utf8") });
  let head: string[] | null = null;
  let iIn = -1;
  for await (const line of rl) {
    const c = line.split(",");
    if (!head) {
      head = c;
      iIn = head.indexOf("입차일시");
      continue;
    }
    rows++;
    const k = c[iIn]?.slice(0, 13);
    if (k) entries.set(k, (entries.get(k) ?? 0) + 1);
  }
  mkdirSync("data/validation", { recursive: true });
  const day0 = Date.parse("2025-01-01T00:00:00+09:00");
  const kst = (ms: number) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
  const occLines = ["bin_start_kst,occ_3zone,occ_all"];
  for (let i = 0; i < three.raw.length; i++) occLines.push(`${kst(day0 + i * 600e3)},${three.raw[i]},${all.raw[i]}`);
  writeFileSync("data/validation/occ10-2025.csv", occLines.join("\n") + "\n");
  const entLines = ["hour_kst,entries_all", ...[...entries.entries()].sort().map(([k, v]) => `${k},${v}`)];
  writeFileSync("data/validation/entries-hourly-2025.csv", entLines.join("\n") + "\n");
  const sha = createHash("sha256").update(readFileSync(RAW_INOUT2025)).digest("hex");
  writeFileSync(
    "data/validation/meta.json",
    JSON.stringify(
      {
        generatedBy: "npx tsx scripts/build-validation-data.ts",
        source: { dataset: "한국체육산업개발주식회사_올림픽공원 입출차정보(전체구역)", portal: "https://www.data.go.kr/data/15159093/openapi.do", api: "문화데이터광장 API_CPM_008", license: "이용허락범위 제한 없음" },
        raw: { file: RAW_INOUT2025, rows, sha256: sha },
        vehiclesUsed: { occ_3zone: three.used, occ_all: all.used },
        bins: three.raw.length,
      },
      null,
      1,
    ) + "\n",
  );
  console.log({ rows, bins: three.raw.length, hours: entries.size, used3: three.used, usedAll: all.used });
}
void main();
