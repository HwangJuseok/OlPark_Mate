/**
 * 배포된 MCP 서버를 공식 SDK 클라이언트로 직접 호출해 결과를 확인한다(LLM 없음, 비용 0).
 * 사용: npx tsx scripts/mcp-check.ts [--url=https://opmate.vercel.app/api/mcp] [--date=2026-11-29]
 *  → docs/mcp-check.md
 */
import { writeFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
const URL_ = arg("url") ?? "https://opmate.vercel.app/api/mcp";
const DATE = arg("date") ?? "2026-11-29";

async function main() {
  const mcp = new Client({ name: "olpark-mcp-check", version: "1.0.0" });
  await mcp.connect(new StreamableHTTPClientTransport(new URL(URL_)));
  const calls: [string, Record<string, unknown>][] = [
    ...[0, 10, 25].map((m) => ["predict_exit_wait", { venue: "kspodome", event_date: DATE, minutes_after_end: m, lang: "ko" }] as [string, Record<string, unknown>]),
    ["get_ops_forecast", { date: DATE, lang: "ko" }],
  ];
  const md = ["# 배포 MCP 직접 호출 확인", "", `\`scripts/mcp-check.ts\` 실행 기록(${new Date().toISOString()}) · 서버 \`${URL_}\` · LLM 없이 공식 SDK 클라이언트로 호출했다.`, ""];
  for (const [name, args] of calls) {
    const r = await mcp.callTool({ name, arguments: args });
    const text = (r.content as { type: string; text?: string }[]).filter((c) => c.type === "text").map((c) => c.text).join("\n");
    const sc = r.structuredContent as { data?: { at?: unknown; later?: unknown; best?: unknown; overlap?: unknown; fullProb?: unknown } } | undefined;
    const d = sc?.data;
    md.push(`## \`${name}\` \`${JSON.stringify(args)}\``, "", "```text", text.slice(0, 1500), "```", "");
    if (d && name === "predict_exit_wait") md.push("```json", JSON.stringify({ at: d.at, later: d.later, best: d.best }), "```", "");
    if (d && name === "get_ops_forecast") md.push("```json", JSON.stringify({ overlap: d.overlap, fullProb: d.fullProb }).slice(0, 1500), "```", "");
    console.log(name, JSON.stringify(args), "\n", text.slice(0, 600), "\n");
  }
  writeFileSync("docs/mcp-check.md", md.join("\n"));
  await mcp.close();
}
void main().then(() => process.exit(0));
