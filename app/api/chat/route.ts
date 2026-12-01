import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { canSpend, cacheKey, getCached, putCached } from "@/lib/chat/budget";
import { ruleBasedReply } from "@/lib/chat/fallback";
import { isClearlyOffTopic, looksLikeInjection, rateLimit, sanitizeHistory } from "@/lib/chat/guard";
import { routeFor } from "@/lib/chat/routing";
import { llmReply } from "@/lib/chat/llm";
import { hasContext, sanitizeContext } from "@/lib/chat/context";
import type { ChatTurn } from "@/lib/chat/types";
import { detectLang } from "@/lib/lexicon";
import type { Lang } from "@/lib/tools/types";

export const maxDuration = 30;

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const body = (await req.json().catch(() => null)) as { messages?: ChatTurn[]; lang?: Lang; context?: unknown } | null;
  // 사용자 맥락(허락한 위치·계단 없는 길·내 공연) — 이 요청에만 쓰고 저장·로그·응답 캐시하지 않는다
  const ctx = sanitizeContext(body?.context);
  const history: ChatTurn[] = sanitizeHistory(body?.messages); // 역할·길이 검증(차례마다 2,000자, 최근 10차례)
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
  // 경로 선택은 lib/chat/routing.ts(평가 scripts/eval-chat.ts 와 같은 함수)
  const canLlm = !!process.env.ANTHROPIC_API_KEY && !looksLikeInjection(last.content) && (!isClearlyOffTopic(last.content) || !firstTurn);
  let eligible = canLlm && routeFor(last.content, firstTurn) === "llm";
  let rulesReply = null as Awaited<ReturnType<typeof ruleBasedReply>> | null;
  if (!eligible) {
    rulesReply = await ruleBasedReply(last.content, lang, ctx);
    // 규칙이 확신하지 못하면(데이터에 없음) LLM 을 쓸 수 있을 때 LLM 으로 넘긴다. 예산이 없으면 규칙 답(공식 안내 링크)을 그대로
    if (rulesReply.uncertain && canLlm) eligible = true;
  }
  if (eligible) {
    const key = firstTurn && !hasContext(ctx) ? cacheKey(last.content, lang) : null;
    const cached = key ? getCached(key) : null;
    if (cached) return NextResponse.json({ ...cached, cached: true });
    if (!canSpend()) return NextResponse.json({ ...(rulesReply ?? (await ruleBasedReply(last.content, lang, ctx))), fallbackReason: "daily budget" });
    try {
      const reply = await llmReply(history, lang, ctx);
      if (key) putCached(key, reply);
      return NextResponse.json(reply);
    } catch (e) {
      // 키 오류·크레딧 소진·한도 초과·장애 시 규칙 기반으로 폴백
      const reason = e instanceof Anthropic.APIError ? `anthropic ${e.status}` : "llm error";
      const r = await ruleBasedReply(last.content, lang, ctx);
      return NextResponse.json({ ...r, fallbackReason: reason });
    }
  }
  return NextResponse.json(rulesReply ?? (await ruleBasedReply(last.content, lang, ctx)));
}
