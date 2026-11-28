import { isSimpleQuestion } from "./fallback";
import { isClearlyOffTopic, looksLikeInjection } from "./guard";

/**
 * /api/chat 의 경로 선택(배포와 평가가 같은 함수를 쓴다).
 * "rules": 규칙 경로로 먼저 답한다 — 인젝션 흔적, 첫 질문이 공원과 '분명히' 무관할 때(애매하면 LLM), 첫 질문의 '단순 질문'(CHAT_RULES_FIRST=0 이면 끔).
 * "llm": LLM 경로(키·예산이 있을 때). 키·예산이 없으면 호출하는 쪽에서 규칙 경로로 대신한다.
 */
export function routeFor(q: string, firstTurn: boolean, rulesFirstEnabled = process.env.CHAT_RULES_FIRST !== "0"): "rules" | "llm" {
  if (looksLikeInjection(q)) return "rules";
  if (firstTurn && isClearlyOffTopic(q)) return "rules";
  if (rulesFirstEnabled && firstTurn && isSimpleQuestion(q)) return "rules";
  return "llm";
}
