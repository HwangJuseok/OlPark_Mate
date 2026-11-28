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
/** 영문 제목이 없는(한글) 공연 제목에 비한국어 응답이면 "(Korean title)" 표시 — get_events 와 같은 규칙 */
export function koTitle(title: string, lang: Lang) {
  return lang !== "ko" && /[가-힣]/.test(title)
    ? `${title} ${({ ko: "", en: "(Korean title)", ja: "(韓国語タイトル)", zh: "(韩语标题)" } as Record<Lang, string>)[lang]}`
    : title;
}

export function L(lang: Lang, m: Record<Lang, string>) {
  return m[lang] ?? m.en;
}
