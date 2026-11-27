import { LEXICON } from "@/lib/lexicon";

/** IP당 분당 요청 제한 (서버리스 인스턴스 메모리 기준 — 단순·무료. 인스턴스별로 독립 집계됨) */
const hits = new Map<string, number[]>();
export function rateLimit(ip: string, perMin = Number(process.env.CHAT_RATE_LIMIT_PER_MIN ?? 8)) {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (arr.length >= perMin) {
    hits.set(ip, arr);
    return false;
  }
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return true;
}

const PARK_WORDS = [
  "올림픽공원", "올팍", "olympic park", "olpark", "オリンピック公園", "奥林匹克公园", "kspo", "체조경기장", "핸드볼", "올림픽홀", "88잔디", "몽촌", "평화의광장", "미사", "한국체육산업개발",
  "이 공원", "공원", "park", "公園", "公园",
  // 공연 관련(공연장 이름이 없어도 올림픽공원 공연 질문으로 본다: "조용필 콘서트 R석 얼마야?")
  "공연", "콘서트", "뮤지컬", "예매", "티켓", "좌석", "내한", "팬미팅", "팬콘", "concert", "musical", "ticket", "show", "コンサート", "公演", "チケット", "演唱会", "演出", "门票",
];

/** 주제 이탈 판단: 공원 관련 단어·사전 키워드가 하나도 없으면 off-topic */
export function isOnTopic(q: string) {
  const s = q.toLowerCase();
  if (PARK_WORDS.some((w) => s.includes(w))) return true;
  return Object.entries(LEXICON).some(([ko, alts]) => s.includes(ko) || alts.some((a) => s.includes(a.toLowerCase())));
}

/** 프롬프트 인젝션 흔적 (규칙 폴백에서 차단, LLM 모드에서는 시스템 프롬프트로 방어 + 기록) */
export function looksLikeInjection(q: string) {
  return /(ignore (all|previous|the above)|system prompt|you are now|disregard|이전 지시|프롬프트를 (보여|무시)|역할을 바꿔|jailbreak)/i.test(q);
}
