import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { ruleBasedReply } from "@/lib/chat/fallback";
import { isOnTopic, looksLikeInjection, rateLimit } from "@/lib/chat/guard";
import { llmReply } from "@/lib/chat/llm";
import type { ChatTurn } from "@/lib/chat/types";
import { detectLang } from "@/lib/lexicon";
import type { Lang } from "@/lib/tools/types";

export const maxDuration = 30;

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const body = (await req.json().catch(() => null)) as { messages?: ChatTurn[]; lang?: Lang } | null;
  const history = (body?.messages ?? []).filter((m) => m && typeof m.content === "string").slice(-10);
  const last = history.at(-1);
  if (!last || last.role !== "user" || !last.content.trim()) return NextResponse.json({ error: "empty" }, { status: 400 });
  if (last.content.length > 1000) last.content = last.content.slice(0, 1000);
  if (!rateLimit(ip)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const uiLang = (["ko", "en", "ja", "zh"].includes(body?.lang ?? "") ? body!.lang : "ko") as Lang;
  const lang = detectLang(last.content, uiLang);

  // 명백한 주제 이탈·인젝션은 LLM 호출 없이 규칙으로 처리 (비용 절감 + 방어)
  const useLlm = !!process.env.ANTHROPIC_API_KEY && !looksLikeInjection(last.content) && (isOnTopic(last.content) || history.length > 1);
  if (useLlm) {
    try {
      return NextResponse.json(await llmReply(history, lang));
    } catch (e) {
      // 키 오류·한도 초과·장애 시 규칙 기반으로 폴백
      const reason = e instanceof Anthropic.APIError ? `anthropic ${e.status}` : "llm error";
      const r = await ruleBasedReply(last.content, lang);
      return NextResponse.json({ ...r, fallbackReason: reason });
    }
  }
  return NextResponse.json(await ruleBasedReply(last.content, lang));
}
