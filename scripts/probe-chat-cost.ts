/** 챗봇 LLM 비용 실측 (실제 과금됨, 질문당 1센트 미만) (--routing: 과금 없이 라우팅만) — CHAT_DEBUG=1 npx tsx --conditions=react-server --env-file=.env scripts/probe-chat-cost.ts */
import { llmReply } from "../lib/chat/llm";
import { isSimpleQuestion } from "../lib/chat/fallback";

const QS = ["주차 몇 대 남았어?", "토요일 저녁 KSPO DOME 공연 끝나고 차로 나가는 거랑 지하철 중 뭐가 빨라?", "비 오면 1시간 산책 코스 추천해줘", "What's on at Olympic Park this week?"];

async function main() {
  if (process.argv.includes("--routing")) {
    // 과금 없이 라우팅만 확인
    for (const q of [...QS, "오늘 날씨", "화장실 어디야", "KSPO DOME 근처 화장실", "이번 주 공연", "Is it raining today?", "주차하고 공연 보려는데 어떻게 해", "잃어버린 지갑 찾고 싶어요"]) console.log(isSimpleQuestion(q) ? "rules" : "LLM  ", q);
    return;
  }
  let total = 0;
  let n = 0;
  for (const q of QS) {
    if (isSimpleQuestion(q)) {
      console.log(`[rules] ${q}`);
      continue;
    }
    const t = Date.now();
    const r = await llmReply([{ role: "user", content: q }], /^[a-z]/i.test(q) ? "en" : "ko");
    total += r.costUsd ?? 0;
    n++;
    console.log(`[ai] ${q}\n  tools=${r.tools.join(",")} cost=$${r.costUsd} ${Date.now() - t}ms\n  → ${r.text.replace(/\n/g, " ").slice(0, 160)}`);
  }
  console.log(`total $${total.toFixed(5)} (${n} LLM questions) → $5 ≈ ${Math.round(5 / (total / n))} questions`);
}
void main();
