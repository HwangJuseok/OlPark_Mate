import "server-only";
import { z } from "zod";
import { getStationAccess } from "./access";
import { getCrowdCalendar } from "./crowd";
import { getEvents } from "./events";
import { planTripHome, predictExitWait } from "./exit";
import { searchFaq } from "./faq";
import { searchLostItems } from "./lost";
import { getNotices, getParkNews } from "./notices";
import { suggestParkCourse } from "./course";
import { getLocalSports } from "./local";
import { findFacilities } from "./facilities";
import { getDataQualityReport, getOpsForecast } from "./ops";
import { getParkingStatus } from "./parking";
import type { ToolDef, ToolResult } from "./types";
import { getWeather } from "./weather";

/**
 * 도구 레이어 = MCP 도구 = 챗봇 도구 (단일 구현, SPEC 5장)
 * 새 도구는 이 배열에 추가하면 /api/mcp, /api/chat, /api/tools/<name> 에 동시에 노출된다.
 */
export const TOOLS: ToolDef[] = [
  getEvents,
  getParkingStatus,
  predictExitWait,
  planTripHome,
  getStationAccess,
  getWeather,
  getCrowdCalendar,
  searchLostItems,
  searchFaq,
  getNotices,
  getParkNews,
  suggestParkCourse,
  getLocalSports,
  findFacilities,
  getOpsForecast,
  getDataQualityReport,
] as unknown as ToolDef[];

export const TOOL_MAP: Record<string, ToolDef> = Object.fromEntries(
  TOOLS.map((t) => [t.name, t]),
);

export async function callTool(
  name: string,
  args: unknown,
): Promise<ToolResult> {
  const t = TOOL_MAP[name];
  if (!t) throw new Error(`unknown tool: ${name}`);
  const parsed = t.input.parse(args ?? {});
  return t.run(parsed);
}

/** Anthropic tool use / 문서용 JSON Schema */
export function toolJsonSchemas() {
  return TOOLS.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: z.toJSONSchema(t.input, { io: "input" }) as Record<
      string,
      unknown
    >,
  }));
}
