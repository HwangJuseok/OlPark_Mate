import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { canSpend, cacheKey, getCached, putCached } from "@/lib/chat/budget";
import { isSimpleQuestion, ruleBasedReply } from "@/lib/chat/fallback";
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
  const firstTurn = history.length === 1;

  // LLM 을 쓰지 않는 경우 (비용 절감 + 방어, D-019):
  //  - 키 없음 / 인젝션 흔적 / 주제 이탈(첫 질문)
  //  - 규칙으로 충분한 단순 질문(첫 질문, CHAT_RULES_FIRST=0 이면 끔)
  //  - 오늘 예산 소진
  const rulesFirst = process.env.CHAT_RULES_FIRST !== "0" && firstTurn && isSimpleQuestion(last.content);
  const eligible = !!process.env.ANTHROPIC_API_KEY && !looksLikeInjection(last.content) && (isOnTopic(last.content) || !firstTurn) && !rulesFirst;
  if (eligible) {
    const key = firstTurn ? cacheKey(last.content, lang) : null;
    const cached = key ? getCached(key) : null;
    if (cached) return NextResponse.json({ ...cached, cached: true });
    if (!canSpend()) return NextResponse.json({ ...(await ruleBasedReply(last.content, lang)), fallbackReason: "daily budget" });
    try {
      const reply = await llmReply(history, lang);
      if (key) putCached(key, reply);
      return NextResponse.json(reply);
    } catch (e) {
      // 키 오류·크레딧 소진·한도 초과·장애 시 규칙 기반으로 폴백
      const reason = e instanceof Anthropic.APIError ? `anthropic ${e.status}` : "llm error";
      const r = await ruleBasedReply(last.content, lang);
      return NextResponse.json({ ...r, fallbackReason: reason });
    }
  }
  return NextResponse.json(await ruleBasedReply(last.content, lang));
}
