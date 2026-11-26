import { NextResponse } from "next/server";
import { adapters, type AdapterKey } from "@/lib/data";

/** 정규화 데이터 조회 (디버그·개방용). ?limit=n */
export async function GET(req: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  const a = adapters[key as AdapterKey];
  if (!a) return NextResponse.json({ error: "unknown dataset", keys: Object.keys(adapters) }, { status: 404 });
  const limit = Math.min(Number(new URL(req.url).searchParams.get("limit") ?? 50), 500);
  const ds = await a.load();
  return NextResponse.json(
    { source: ds.source, count: ds.items.length, items: ds.items.slice(0, limit) },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}
