import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createMcpServer } from "@/lib/mcp/server";

/**
 * MCP Streamable HTTP 엔드포인트 (/api/mcp)
 * 서버리스(Vercel)에 맞게 stateless + JSON 응답 모드. 요청마다 서버/트랜스포트를 새로 만든다.
 */
export const maxDuration = 30;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

async function handle(req: Request) {
  const server = createMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  const res = await transport.handleRequest(req);
  const headers = new Headers(res.headers);
  Object.entries(CORS).forEach(([k, v]) => headers.set(k, v));
  return new Response(res.body, { status: res.status, headers });
}

export const POST = handle;
export const DELETE = handle;
export async function GET(req: Request) {
  // 브라우저로 열었을 때는 안내 JSON, MCP 클라이언트(SSE 요청)는 트랜스포트로 전달
  if (!(req.headers.get("accept") ?? "").includes("text/event-stream")) {
    return Response.json(
      { name: "olpark-agent", transport: "streamable-http", endpoint: new URL(req.url).pathname, docs: "/developers" },
      { headers: CORS }
    );
  }
  return handle(req);
}
export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
