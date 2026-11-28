/**
 * MCP 외부 연결 시연 — 배포된 MCP 서버(https://opmate.vercel.app/api/mcp)에 공식 SDK 클라이언트로 접속해 도구 목록을 받고,
 * Claude(tool use)가 그 MCP 도구들만으로 영어 질문 3개에 답하게 한다. 질문·도구 호출·도구 결과(출처 포함)·답변 전체를 docs/mcp-demo.md 에 남긴다.
 * 사용: npx tsx --env-file=.env scripts/mcp-demo.ts [--url=https://opmate.vercel.app/api/mcp] [--model=claude-haiku-5-5]
 * 비용 상한: --budget(기본 $0.20). 앱 챗봇과 같은 모델·단가(lib/chat/budget.ts)로 계산한다.
 */
import { writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
const URL_ = arg("url") ?? "https://opmate.vercel.app/api/mcp";
const MODEL = arg("model") ?? process.env.ANTHROPIC_MODEL ?? "claude-haiku-5-5";
const BUDGET = Number(arg("budget") ?? 0.2);
const PRICE = { input: 0.1, output: 0.5, cacheWrite: 0.125, cacheRead: 0.01 }; // lib/chat/budget.ts 와 같은 단가(Haiku 5.5, USD/100만 토큰)
const QUESTIONS = [
  "I'm at the KSPO DOME concert tonight. When should I leave to avoid the parking jam?",
  "Is there step-free access from the subway to KSPO DOME?",
  "I lost my wallet at Olympic Park yesterday. Where can I check?",
];
const SYSTEM = "You are a helpful assistant for visitors to Olympic Park in Seoul. Use the provided MCP tools (Olympic Park public data) for every factual claim, and cite the data source named in the tool result. If the data does not cover something, say so. Answer in English, briefly.";

async function main() {
  const mcp = new Client({ name: "olpark-mcp-demo", version: "1.0.0" });
  await mcp.connect(new StreamableHTTPClientTransport(new URL(URL_)));
  const { tools } = await mcp.listTools();
  const anthropic = new Anthropic();
  const atools: Anthropic.Tool[] = tools.map((t) => ({ name: t.name, description: t.description ?? "", input_schema: t.inputSchema as Anthropic.Tool.InputSchema }));
  let spent = 0;
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const md: string[] = [
    "# MCP 외부 연결 시연",
    "",
    `\`scripts/mcp-demo.ts\` 실행 기록(${new Date().toISOString()}).`,
    "",
    `- MCP 서버: \`${URL_}\` (Streamable HTTP, 인증 없음)`,
    "- 클라이언트: `@modelcontextprotocol/sdk` 공식 클라이언트",
    `- 모델: \`${MODEL}\` (tool use)`,
    "- 방식: 올팍메이트 앱 코드는 쓰지 않았다. **MCP 로 받은 도구 목록과 도구 결과만으로** 답했다.",
    "",
    `## 받은 도구 ${tools.length}개`,
    "",
    tools.map((t) => `\`${t.name}\``).join(" · "),
    "",
  ];
  for (const q of QUESTIONS) {
    md.push(`## Q. ${q}`, "");
    const messages: Anthropic.MessageParam[] = [{ role: "user", content: `[context] today=${today} (Asia/Seoul)\n\n${q}` }];
    let answer = "";
    for (let round = 0; round < 4 && spent < BUDGET; round++) {
      const res = await anthropic.messages.create({ model: MODEL, max_tokens: 1024, system: SYSTEM, tools: atools, messages });
      const u = res.usage;
      spent += (u.input_tokens * PRICE.input + u.output_tokens * PRICE.output + (u.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite + (u.cache_read_input_tokens ?? 0) * PRICE.cacheRead) / 1e6;
      const text = res.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
      if (res.stop_reason !== "tool_use") {
        answer = text;
        break;
      }
      messages.push({ role: "assistant", content: res.content });
      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const b of res.content) {
        if (b.type !== "tool_use") continue;
        const r = await mcp.callTool({ name: b.name, arguments: b.input as Record<string, unknown> });
        const out = (r.content as { type: string; text?: string }[]).filter((c) => c.type === "text").map((c) => c.text).join("\n");
        md.push(`**도구 호출** \`${b.name}\` \`${JSON.stringify(b.input)}\``, "", "```text", out.slice(0, 1200), "```", "");
        results.push({ type: "tool_result", tool_use_id: b.id, content: out.slice(0, 4000) + "\n\n(structured data: " + JSON.stringify(r.structuredContent ?? {}).slice(0, 3000) + ")" });
      }
      messages.push({ role: "user", content: results });
    }
    md.push("**답변**", "", answer ? answer.split("\n").map((l) => `> ${l}`).join("\n") : "> (예산 상한 또는 왕복 상한으로 답을 끝내지 못함)", "");
    console.log("Q:", q, "\nA:", answer.slice(0, 300), "\n");
  }
  md.push(`---`, "", `LLM 비용(추정): $${spent.toFixed(4)} · 상한 $${BUDGET}`, "");
  writeFileSync("docs/mcp-demo.md", md.join("\n"));
  await mcp.close();
  console.log("→ docs/mcp-demo.md", `$${spent.toFixed(4)}`);
}
void main().then(() => process.exit(0));
