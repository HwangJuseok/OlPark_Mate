/** 새 수집 경로(D-077)로 유실물을 실시간으로 받아 근거 숫자를 센다(저장 안 함). 사용: npx tsx --conditions=react-server --env-file=.env scripts/probe-lost-live.ts */
import { adapters } from "../lib/data/index";
import { getStatuses } from "../lib/data/adapter";
import { parseLostEntries } from "../lib/data/lostParse";
import { countDateMismatches, newestLostDate } from "../lib/data/lostDates";
import { lostSummary } from "../lib/data/lostStatus";
import { buildTransfers, latestTransfer, transferCycleDays } from "../lib/data/lostTransfer";
async function main() {
  const t0 = Date.now();
  const ds = await adapters.lostItems.loadFresh();
  const st = getStatuses().find((s) => s.key === "lostItems");
  console.log(`mode=${ds.source.mode} items=${ds.items.length} ${Date.now() - t0}ms liveError=${st?.liveError ?? "-"}`);
  const entries = ds.items.flatMap((i) => parseLostEntries(i.detail).map((e) => ({ ...e, post: i.foundDate })));
  const now = Date.parse("2026-11-30T12:00:00+09:00");
  const transfers = buildTransfers(ds.items);
  const c = lostSummary(entries, transfers, now);
  const dates = entries.map((e) => e.date).sort();
  console.log(`newestPost=${newestLostDate(ds.items)} newestReceipt=${dates.at(-1)} entries=${entries.length} held=${c.held} transferred=${c.transferred} check=${c.check} contacted=${c.contacted} mismatches=${countDateMismatches(ds.items)}`);
  console.log(`transfers=${transfers.length} cycleDays=${transferCycleDays(transfers)} latest=${JSON.stringify(latestTransfer(transfers))}`);
  console.log(`posts with table=${ds.items.filter((i) => parseLostEntries(i.detail).length).length} without=${ds.items.filter((i) => !parseLostEntries(i.detail).length).length}`);
  console.log("newest 5:", ds.items.slice(0, 5).map((i) => `${i.foundDate} ${i.item.slice(0, 30)}`).join(" | "));
  console.log("oldest 3:", ds.items.slice(-3).map((i) => `${i.foundDate} ${i.item.slice(0, 30)}`).join(" | "));
  const byYear: Record<string, number> = {}; for (const i of ds.items) byYear[i.foundDate.slice(0, 4)] = (byYear[i.foundDate.slice(0, 4)] ?? 0) + 1; console.log("byYear", JSON.stringify(byYear));
}
void main();
