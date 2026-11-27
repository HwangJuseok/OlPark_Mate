/** 귀가 플랜 도구에 지하철 실시간 도착이 붙는지 확인 — npx tsx --conditions=react-server --env-file=.env scripts/probe-subway-tool.ts */
import "../lib/data/seoul";
import { callTool } from "../lib/tools";

async function main() {
  for (const venue of ["kspodome", "olympichall", "lawn88"]) {
    const r = await callTool("plan_trip_home", { venue, mode: "subway", lang: "ko" });
    const d = (r.data as { plan: { subway?: { station: string; realtime?: { line: string; msg: string }[] } } }).plan;
    console.log(venue, d.subway?.station, JSON.stringify(d.subway?.realtime ?? null));
  }
}
void main();
