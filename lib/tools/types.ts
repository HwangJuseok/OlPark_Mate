import type { z } from "zod";
import type { SourceMeta } from "@/lib/data/types";

export type Lang = "ko" | "en" | "ja" | "zh";

export interface ToolResult<T = unknown> {
  data: T;
  sources: SourceMeta[];
  /** 사람/LLM이 바로 읽을 수 있는 한 줄 요약 (요청 언어) */
  summary: string;
  /**
   * 챗봇 LLM 에 넘길 간추린 보기(있으면 data 대신 이것을 넘긴다). 목록이 긴 도구는 답에 필요한 항목만 전부 담아
   * 글자 수 제한에 잘려 "일부만 보인다"는 답이 나오지 않게 한다(F-08). MCP·REST 응답에는 나가지 않는다
   */
  llm?: unknown;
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
/** 영문 제목이 없는(한글) 공연 제목에 비한국어 응답이면 "(Korean title)" 표시 — get_events 와 같은 규칙 */
export function koTitle(title: string, lang: Lang) {
  return lang !== "ko" && /[가-힣]/.test(title)
    ? `${title} ${({ ko: "", en: "(Korean title)", ja: "(韓国語タイトル)", zh: "(韩语标题)" } as Record<Lang, string>)[lang]}`
    : title;
}

/**
 * 한국어뿐인 자유 텍스트(물건 이름·장소·FAQ 본문 등)를 다른 언어 답에 넣을 때: 번역을 지어내지 않고 원문을 그대로 두되 원문임을 표시한다(F-12).
 * 예: en "카드지갑 (Korean original)", ja "카드지갑(韓国語原文)", zh "카드지갑(韩语原文)"
 */
export const ORIGINAL_MARK: Record<Lang, string> = { ko: "", en: " (Korean original)", ja: "(韓国語原文)", zh: "(韩语原文)" };
export function koOriginal(text: string | undefined, lang: Lang) {
  const s = text ?? "";
  return lang !== "ko" && /[가-힣]/.test(s) ? `${s}${ORIGINAL_MARK[lang]}` : s;
}

export function L(lang: Lang, m: Record<Lang, string>) {
  return m[lang] ?? m.en;
}
