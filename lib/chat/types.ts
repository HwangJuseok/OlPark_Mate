import type { SourceMeta } from "@/lib/data/types";
import type { Lang, ToolResult } from "@/lib/tools/types";
import type { ChatAction } from "./actions";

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
  /** 답 아래 행동 버튼(지도·계단 없는 길·전화) — 도구 결과의 실제 값으로만(lib/chat/actions.ts) */
  actions?: ChatAction[];
  /** 규칙 경로가 확신하지 못함(데이터에 없음) — /api/chat 은 LLM 을 쓸 수 있으면 LLM 으로 넘긴다 */
  uncertain?: boolean;
}
