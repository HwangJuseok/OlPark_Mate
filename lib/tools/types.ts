import type { z } from "zod";
import type { SourceMeta } from "@/lib/data/types";

export type Lang = "ko" | "en" | "ja" | "zh";

export interface ToolResult<T = unknown> {
  data: T;
  sources: SourceMeta[];
  /** 사람/LLM이 바로 읽을 수 있는 한 줄 요약 (요청 언어) */
  summary: string;
  /** 채팅 카드 렌더링 타입 */
  card?: "events" | "parking" | "exit" | "trip" | "weather" | "crowd" | "lost" | "faq" | "course" | "notices" | "local" | "ops" | "quality" | "facilities";
}

export interface ToolDef<S extends z.ZodObject = z.ZodObject> {
  name: string;
  title: string;
  description: string;
  input: S;
  run: (args: z.infer<S>) => Promise<ToolResult>;
}

export function defineTool<S extends z.ZodObject>(t: ToolDef<S>): ToolDef<S> {
  return t;
}

/** 4개 언어 문구 선택 */
export function L(lang: Lang, m: Record<Lang, string>) {
  return m[lang] ?? m.en;
}
