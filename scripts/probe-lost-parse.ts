/** 습득물 공고 본문 파싱 확인 — npx tsx scripts/probe-lost-parse.ts */
import { readFileSync } from "node:fs";
import { parseLostEntries } from "../lib/data/lostParse";

const items = JSON.parse(readFileSync("data/processed/lostItems.json", "utf8")).items as { item: string; detail?: string }[];
let n = 0;
let noPlace = 0;
let noHow = 0;
for (const it of items) {
  const es = parseLostEntries(it.detail);
  n += es.length;
  noPlace += es.filter((e) => !e.place).length;
  noHow += es.filter((e) => !e.how).length;
}
console.log(`posts ${items.length} → entries ${n} (장소 없음 ${noPlace}, 확인방법 없음 ${noHow})`);
for (const e of items.flatMap((i) => parseLostEntries(i.detail)).slice(0, 14)) console.log(`${e.date} | ${e.item} | ${e.qty ?? ""} | ${e.place ?? "-"} | ${e.how ?? "-"} | ${e.center ?? "-"}${e.contacted ? " | 연락완료" : ""}`);
