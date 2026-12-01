/**
 * 유실물 공고 → 물건 단위 건수 재현(기획서 2-2 '물건 단위 419건 · 이관 안내 글 28건'의 근거, D-080).
 * 입력: data/processed/lostItems.json(공공데이터포털 유실물 공고 저장본, 읽기만). 공고 본문 표를 앱과 같은 파서(lib/data/lostParse.ts parseLostEntries)로
 * 물건 한 줄씩 풀어 센다. 이관 안내 글은 제목에 '이관'이 든 공고.
 * 사용: npx tsx scripts/count-lost-entries.ts
 */
import { readFileSync } from "node:fs";
import { parseLostEntries } from "../lib/data/lostParse";

const d = JSON.parse(readFileSync("data/processed/lostItems.json", "utf8")) as { items: { detail?: string; item?: string }[] };
let entries = 0;
let postsWithEntries = 0;
let transferPosts = 0;
for (const it of d.items) {
  const e = parseLostEntries(it.detail);
  if (e.length) postsWithEntries++;
  entries += e.length;
  if (/이관/.test(it.item ?? "")) transferPosts++;
}
console.log(`공고 ${d.items.length}행 · 물건이 든 공고 ${postsWithEntries}건 → 물건 ${entries}건 · 이관 안내 글 ${transferPosts}건`);
