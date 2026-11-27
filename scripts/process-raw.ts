/**
 * data.go.kr 파일데이터 → data/processed/<key>.json (정규화 + source 메타 + 품질 진단)
 * 소스 우선순위: odcloud 자동변환 API(DATA_GO_KR_KEY, 실제 호출 확인) → data/raw/<key>.csv(CP949 원본)
 * 정규화 규칙은 lib/data/fileNormalizers.ts (실시간 어댑터와 공용). 키 값은 출력하지 않는다.
 * 사용: npx tsx --env-file=.env scripts/process-raw.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import iconv from "iconv-lite";
import Papa from "papaparse";
import { FILE_NORMALIZERS, type Row } from "../lib/data/fileNormalizers";
import { ODCLOUD_DATASETS, fetchOdcloudAll } from "../lib/data/odcloudSpec";
import { DATASET_MAP } from "../lib/data/registry";

const RAW = path.resolve("data/raw");
const OUT = path.resolve("data/processed");
mkdirSync(OUT, { recursive: true });

function loadCsv(key: string): Row[] | null {
  const file = path.join(RAW, `${key}.csv`);
  if (!existsSync(file)) return null;
  const buf = readFileSync(file);
  const text = buf[0] === 0xef && buf[1] === 0xbb ? buf.toString("utf8").slice(1) : iconv.decode(buf, "cp949");
  return Papa.parse<Row>(text, { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() }).data;
}

async function main() {
  const quality: Record<string, { rows: number; kept: number; issues: string[]; via: string }> = {};
  const key = process.env.DATA_GO_KR_KEY;
  for (const [name, norm] of Object.entries(FILE_NORMALIZERS)) {
    let rows: Row[] | null = null;
    let via = "";
    if (key && ODCLOUD_DATASETS[name]) {
      try {
        const r = await fetchOdcloudAll(ODCLOUD_DATASETS[name], key);
        rows = r.rows;
        via = `odcloud ${r.spec.summary}`;
      } catch (e) {
        via = `odcloud 실패(${e instanceof Error ? e.message : e}) → `;
      }
    }
    if (!rows) {
      rows = loadCsv(name);
      via += rows ? "CSV(data/raw)" : "없음";
    }
    if (!rows) {
      console.log(`${name.padEnd(18)} 건너뜀 (${via})`);
      continue;
    }
    const { items, issues } = norm(rows);
    const info = DATASET_MAP[name];
    quality[name] = { rows: rows.length, kept: items.length, issues, via };
    writeFileSync(
      path.join(OUT, `${name}.json`),
      JSON.stringify({ source: { key: name, dataset: info.nameKo, provider: info.provider, url: info.url, mode: "file" }, fetchedAt: new Date().toISOString(), via, items })
    );
    console.log(`${name.padEnd(18)} rows=${rows.length} kept=${items.length}  via ${via}`);
  }
  writeFileSync(path.join(OUT, "_quality-file.json"), JSON.stringify({ generatedAt: new Date().toISOString(), datasets: quality }, null, 2));
}
void main();
