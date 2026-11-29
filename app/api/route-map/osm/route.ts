import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

/**
 * 지도 패널의 폴백 경로 — data/processed/venue-routes.geojson(OSM 보행로로 미리 계산, © OpenStreetMap contributors, ODbL)에서
 * 공연장·역·종류(normal|stepFree)에 맞는 경로만 돌려준다(가장 짧은 출발점이 best). 챗봇·MCP 도구는 쓰지 않는다.
 */
type Feature = { type: "Feature"; properties: { venue: string; station: string; kind: string; best: boolean } & Record<string, unknown>; geometry: unknown };
let cache: { features: Feature[]; attribution: string; source: unknown } | null = null;

export async function GET(req: Request) {
  const u = new URL(req.url);
  const venue = u.searchParams.get("venue") ?? "";
  const station = u.searchParams.get("station") ?? "";
  const kind = u.searchParams.get("kind") === "stepFree" ? "stepFree" : "normal";
  if (!cache) {
    try {
      cache = JSON.parse(await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "data/processed/venue-routes.geojson"), "utf8"));
    } catch {
      return NextResponse.json({ error: "no routes" }, { status: 503 });
    }
  }
  const features = cache!.features.filter((f) => f.properties.venue === venue && f.properties.station === station && f.properties.kind === kind);
  return NextResponse.json(
    { attribution: cache!.attribution, source: cache!.source, features },
    { headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" } },
  );
}
