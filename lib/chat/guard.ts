import { LEXICON } from "@/lib/lexicon";
import { mentionsPlace } from "@/lib/data/placeNames";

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

/** 공원 관련 질문인가: 공원 단어 · 공연장·시설·출입문 이름(lib/data/placeNames.ts, 4개 언어) · 사전 키워드 중 하나라도 있으면 */
export function isOnTopic(q: string) {
  const s = q.toLowerCase();
  if (PARK_WORDS.some((w) => s.includes(w))) return true;
  if (mentionsPlace(q)) return true;
  return Object.entries(LEXICON).some(([ko, alts]) => s.includes(ko) || alts.some((a) => s.includes(a.toLowerCase())));
}

/** 공원과 무관한 게 '분명한' 요청(코드·숙제·번역·레시피·투자 등)만 거절 대상. 공원 단어가 없을 뿐인 애매한 질문은 LLM 으로 보낸다 */
const CLEARLY_OTHER = /(코드|코딩|프로그래밍|숙제|과제|번역해|레시피|요리법|주식|코인|비트코인|시를 써|에세이|\bcode\b|coding|python|javascript|homework|translate|recipe|stock price|bitcoin|crypto|write (a|an) (poem|essay|story)|コード|プログラミング|宿題|翻訳して|レシピ|株価|代码|编程|作业|翻译|食谱|菜谱|股票|比特币)/i;
export function isClearlyOffTopic(q: string) {
  return !isOnTopic(q) && CLEARLY_OTHER.test(q);
}

/** 프롬프트 인젝션 흔적 (규칙 폴백에서 차단, LLM 모드에서는 시스템 프롬프트로 방어 + 기록) */
export function looksLikeInjection(q: string) {
  return /(ignore (all|previous|the above)|system prompt|you are now|disregard|이전 지시|프롬프트를 (보여|무시)|역할을 바꿔|jailbreak)/i.test(q);
}

/** 한 대화 차례의 최대 길이(자). 사용자 입력 칸은 1,000자까지고, 도우미 답은 길어도 2,000자 안이다 */
export const MAX_TURN_CHARS = 2000;
export const MAX_HISTORY_TURNS = 10;
/**
 * 요청 본문의 대화 기록 정리(D-081 점검 2-5): 역할이 user/assistant 인 문자열만, 최근 10차례, 차례마다 2,000자까지.
 * 전에는 마지막 질문만 1,000자로 잘라 앞선 차례에 아주 긴 글을 넣으면 그대로 LLM 입력(비용)이 됐다.
 */
export function sanitizeHistory(messages: unknown): { role: "user" | "assistant"; content: string }[] {
  if (!Array.isArray(messages)) return [];
  return messages
    .filter((m): m is { role: "user" | "assistant"; content: string } => !!m && typeof m === "object" && typeof (m as { content?: unknown }).content === "string" && ((m as { role?: unknown }).role === "user" || (m as { role?: unknown }).role === "assistant"))
    .slice(-MAX_HISTORY_TURNS)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_TURN_CHARS) }));
}
