import type { SourceMeta } from "@/lib/data/types";
import type { Lang, ToolResult } from "@/lib/tools/types";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatCard {
  tool: string;
  card: ToolResult["card"];
  data: unknown;
}

export interface ChatReply {
  text: string;
  cards: ChatCard[];
  sources: SourceMeta[];
  mode: "ai" | "rules";
  tools: string[];
  lang: Lang;
  /** LLM 모드일 때 이 답변의 추정 비용(USD) */
  costUsd?: number;
  /** 부른 도구들의 요약문(평가에서 답의 수치를 확인할 때 씀 — scripts/eval-chat.ts) */
  toolSummaries?: string[];
}
