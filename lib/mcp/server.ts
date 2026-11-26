import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { DATASETS } from "@/lib/data/registry";
import { callTool, TOOLS } from "@/lib/tools";

/**
 * MCP 서버 — 챗봇과 동일한 lib/tools 를 그대로 등록한다 (단일 구현).
 * 각 도구 응답: 한 줄 요약(text) + structuredContent(data, sources)
 */
export function createMcpServer() {
  const server = new McpServer(
    { name: "olpark-agent", version: "1.0.0", title: "OlPark Agent — 올림픽공원 공공데이터" },
    {
      instructions:
        "Olympic Park (Seoul) public-data tools from Korea Sports Promotion Co. (한국체육산업개발). Every result includes `sources` with mode live/file/fixture — mention when data is a fixture (sample) or the exit model is synthetic. Cite '출처: 한국체육산업개발 <dataset>'.",
    }
  );

  for (const t of TOOLS) {
    server.registerTool(
      t.name,
      { title: t.title, description: t.description, inputSchema: t.input, annotations: { readOnlyHint: true, openWorldHint: true } },
      async (args: unknown) => {
        try {
          const r = await callTool(t.name, args);
          const sources = r.sources.map((s) => ({ dataset: s.dataset, provider: s.provider, url: s.url, mode: s.mode, fetchedAt: s.fetchedAt }));
          return {
            content: [{ type: "text" as const, text: `${r.summary}\n\n출처: ${sources.map((s) => `${s.provider} ${s.dataset} [${s.mode}]`).join(", ")}` }],
            structuredContent: { data: r.data as Record<string, unknown>, sources },
          };
        } catch (e) {
          return { isError: true, content: [{ type: "text" as const, text: e instanceof Error ? e.message : String(e) }] };
        }
      }
    );
  }

  server.registerResource(
    "datasets",
    "olpark://datasets",
    { title: "활용 공공데이터 목록", description: "OlPark Agent 가 연결한 데이터셋 카탈로그", mimeType: "application/json" },
    async (uri) => ({ contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(DATASETS, null, 1) }] })
  );

  return server;
}
