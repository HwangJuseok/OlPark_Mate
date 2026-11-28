/** 배포 MCP 도구 하나 호출(확인용): npx tsx scripts/_mcp-call.ts <tool> '<json args>' [--until=<text>] */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
const [name, json] = process.argv.slice(2);
const until = process.argv.find((a) => a.startsWith("--until="))?.slice(8);
async function once() {
  const mcp = new Client({ name: "olpark-check", version: "1.0.0" });
  await mcp.connect(new StreamableHTTPClientTransport(new URL("https://opmate.vercel.app/api/mcp")));
  const r = await mcp.callTool({ name, arguments: JSON.parse(json) });
  await mcp.close();
  return (r.content as { type: string; text?: string }[]).filter((c) => c.type === "text").map((c) => c.text).join("\n");
}
async function main() {
  for (let i = 0; i < 20; i++) {
    const t = await once();
    if (!until || t.includes(until)) return console.log(t);
    await new Promise((r) => setTimeout(r, 20_000));
  }
  console.log("(새 배포가 아직 반영되지 않음)");
}
void main().then(() => process.exit(0));
