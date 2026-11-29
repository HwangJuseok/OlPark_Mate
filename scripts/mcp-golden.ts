/** 배포 MCP 골든 — 3개 도구를 배포 서버에서 호출해 저장(E-1). 사용: npx tsx scripts/mcp-golden.ts [--check] */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
const OUT = "eval/golden/mcp-deployed.json";
const CALLS: [string, Record<string, unknown>][] = [
  ["get_station_access", { venue: "olympichall", lang: "ja" }],
  ["get_events", { date_from: "2026-11-30", date_to: "2026-11-30", lang: "en" }],
  ["get_ops_forecast", { date: "2026-11-30", lang: "en" }],
];
async function main() {
  const mcp = new Client({ name: "olpark-golden", version: "1.0.0" });
  await mcp.connect(new StreamableHTTPClientTransport(new URL("https://opmate.vercel.app/api/mcp")));
  const out: Record<string, string> = {};
  for (const [n, a] of CALLS) {
    const r = await mcp.callTool({ name: n, arguments: a });
    out[`${n} ${JSON.stringify(a)}`] = (r.content as { type: string; text?: string }[]).filter((c) => c.type === "text").map((c) => c.text).join("\n");
  }
  await mcp.close();
  if (process.argv.includes("--check")) {
    const saved = JSON.parse(readFileSync(OUT, "utf8")) as Record<string, string>;
    const diff = Object.keys(out).filter((k) => saved[k] !== out[k]);
    if (diff.length) {
      console.error("배포 MCP 응답이 골든과 다름:", diff);
      for (const k of diff) console.error(`--- ${k}\n저장: ${saved[k]}\n지금: ${out[k]}`);
      process.exit(1);
    }
    console.log("배포 MCP 응답 3건 골든과 같음");
    return;
  }
  mkdirSync("eval/golden", { recursive: true });
  if (existsSync(OUT) && !process.argv.includes("--force")) throw new Error(`${OUT} 있음 — --force`);
  writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
  console.log("→", OUT);
}
void main().then(() => process.exit(process.exitCode ?? 0));
