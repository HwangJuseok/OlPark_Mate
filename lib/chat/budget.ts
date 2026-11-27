import "server-only";
import { todayKST } from "@/lib/time";
import type { ChatReply } from "./types";

/**
 * 챗봇 LLM 비용 절약 장치 (D-019)
 *  1) 일일 예산: 하루(KST) 추정 지출이 CHAT_DAILY_BUDGET_USD(기본 $0.15)를 넘으면 그날은 규칙 기반으로만 답한다.
 *     → $5 크레딧이 최소 약 33일은 간다. 실제 사용량이 적으면 훨씬 오래 간다.
 *  2) 같은 질문 응답 캐시: 첫 질문(대화 이력 없음)이 같으면 10분간 LLM 응답을 재사용한다.
 * 한계: 서버리스 인스턴스 메모리 기준이라 인스턴스마다 따로 센다. 최종 상한은 Claude Console 의 월 지출 한도로 건다.
 */

// Claude Haiku 5.5 단가(USD / 100만 토큰, 프롬프트 10만 토큰 이하) — claude-api 스킬 모델표 2026-11-03 기준
const PRICE = { input: 0.1, output: 0.5, cacheWrite: 0.125, cacheRead: 0.01 };

export interface UsageLike {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

export function costUsd(u: UsageLike) {
  return (
    (u.input_tokens * PRICE.input + u.output_tokens * PRICE.output + (u.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite + (u.cache_read_input_tokens ?? 0) * PRICE.cacheRead) /
    1e6
  );
}

let day = "";
let spent = 0;
let calls = 0;

function roll() {
  const t = todayKST();
  if (t !== day) {
    day = t;
    spent = 0;
    calls = 0;
  }
}

export function dailyBudget() {
  return Number(process.env.CHAT_DAILY_BUDGET_USD ?? 0.15);
}

export function canSpend() {
  roll();
  return spent < dailyBudget();
}

export function recordSpend(usd: number) {
  roll();
  spent += usd;
  calls++;
}

export function budgetStatus() {
  roll();
  return { day, spentUsd: Math.round(spent * 1e5) / 1e5, calls, budgetUsd: dailyBudget() };
}

// ---- 같은 질문 응답 캐시 ----
const TTL = 10 * 60e3;
const cache = new Map<string, { at: number; v: ChatReply }>();
const norm = (q: string) => q.toLowerCase().replace(/[\s?!.,~。？！、]+/g, "");

export function cacheKey(q: string, lang: string) {
  return `${todayKST()}|${lang}|${norm(q)}`;
}

export function getCached(key: string) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.v;
  if (hit) cache.delete(key);
  return null;
}

export function putCached(key: string, v: ChatReply) {
  if (cache.size > 500) cache.clear();
  cache.set(key, { at: Date.now(), v });
}
