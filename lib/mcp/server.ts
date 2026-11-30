import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { DATASETS } from "@/lib/data/registry";
import { callTool, TOOLS } from "@/lib/tools";
import { sourceLabel, sourceLine } from "@/lib/data/sourceLabel";
import type { Lang } from "@/lib/tools/types";

/**
 * MCP 서버 — 챗봇과 동일한 lib/tools 를 그대로 등록한다 (단일 구현).
 * 각 도구 응답: 한 줄 요약(text) + structuredContent(data, sources)
 */
export function createMcpServer() {
  const server = new McpServer(
    { name: "olpark-mate", version: "1.0.0", title: "올팍메이트 — 올림픽공원 공공데이터" },
    {
      instructions:
        "Olympic Park (Seoul) public-data tools from Korea Sports Promotion Co. (한국체육산업개발). Every result includes `sources` with a mode: live = fetched from the source just now; file = a saved copy of real data taken at a fixed time (real data, not a sample); fixture = example data. Mention it only when data is a fixture (example) or the exit model is synthetic, and never call file data a sample. Pass `lang` (ko/en/ja/zh) to get the summary and the source line in that language. Cite the source line as the tool returns it, in the answer's language: ko '출처: 한국체육산업개발(주), <데이터 이름> [mode]', en 'Source: Korea Sports Promotion Co. (KSPO&CO), <English name> (<Korean name>) [mode]', ja '出典: …', zh '来源: …'. Keep the original Korean dataset name in parentheses (source attribution; the name is the title registered on the Korean public data portal).",
    }
  );

  for (const t of TOOLS) {
    server.registerTool(
      t.name,
      { title: t.title, description: t.description, inputSchema: t.input, annotations: { readOnlyHint: true, openWorldHint: true } },
      async (args: unknown) => {
        try {
          const r = await callTool(t.name, args);
          // 출처 줄은 응답 언어로(원래 이름은 structuredContent 에 그대로 둔다)
          const al = (args as { lang?: string } | undefined)?.lang;
          const lang: Lang = al === "en" || al === "ja" || al === "zh" ? al : "ko";
          const sources = r.sources.map((s) => {
            const lb = sourceLabel(s, lang);
            return { dataset: s.dataset, provider: s.provider, url: s.url, mode: s.mode, fetchedAt: s.fetchedAt, ...(lang === "ko" ? {} : { datasetLabel: lb.dataset, providerLabel: lb.provider }) };
          });
          return {
            content: [{ type: "text" as const, text: `${r.summary}\n\n${sourceLine(r.sources, lang)}` }],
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
    { title: "활용 공공데이터 목록", description: "올팍메이트가 연결한 데이터셋 카탈로그", mimeType: "application/json" },
    async (uri) => ({ contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(DATASETS, null, 1) }] })
  );

  return server;
}
