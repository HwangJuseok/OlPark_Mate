/** 다가오는 공연(공연정보 통합 API_CCA_144) 연결 확인 — npx tsx --conditions=react-server --env-file=.env scripts/probe-perf.ts */
import { adapters } from "../lib/data";
import { getEvents, type EventsData } from "../lib/tools/events";
import { addDays, todayKST } from "../lib/time";

async function main() {
  const t0 = Date.now();
  const perf = await adapters.perf.load();
  console.log(`perf: mode=${perf.source.mode} items=${perf.items.length} ${Date.now() - t0}ms`);
  const today = todayKST();
  const r = await getEvents.run({ date_from: today, date_to: addDays(today, 30), lang: "ko" });
  const d = r.data as EventsData;
  console.log(r.summary);
  for (const e of d.events) console.log(`${e.startDate}~${e.endDate ?? ""} | ${e.venueName ?? "?"} | ${e.title.slice(0, 32)} | poster:${e.imageUrl ? "Y" : "-"} time:${e.schedule ?? "-"} price:${e.price ? "Y" : "-"} book:${e.booking?.length ?? 0}`);
  const noVenue = perf.items.filter((e) => !e.venue);
  console.log("venue 미매칭:", noVenue.length, noVenue.slice(0, 5).map((e) => e.title.slice(0, 30)));
}
void main();
