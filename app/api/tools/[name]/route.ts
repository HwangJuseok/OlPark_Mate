import { NextResponse } from "next/server";
import { callTool, TOOL_MAP, toolJsonSchemas } from "@/lib/tools";

/** REST 래퍼: GET /api/tools/<name>?a=b  또는 POST JSON — 화면(클라이언트 컴포넌트)과 외부 개발자용 */
async function handle(name: string, args: Record<string, unknown>) {
  if (name === "_list") return NextResponse.json(toolJsonSchemas());
  if (!TOOL_MAP[name]) return NextResponse.json({ error: "unknown tool" }, { status: 404 });
  try {
    return NextResponse.json(await callTool(name, args), { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}

export async function GET(req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const sp = new URL(req.url).searchParams;
  const args: Record<string, unknown> = {};
  sp.forEach((v, k) => (args[k] = /^-?\d+(\.\d+)?$/.test(v) && k !== "query" ? Number(v) : v));
  return handle(name, args);
}

export async function POST(req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  return handle(name, body);
}
