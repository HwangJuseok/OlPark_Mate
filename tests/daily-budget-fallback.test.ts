import { describe, expect, it, vi } from "vitest";

/**
 * 하루 예산(CHAT_DAILY_BUDGET_USD, 기본 $0.15 — lib/chat/budget.ts)을 넘으면 그날은 LLM 을 부르지 않고 규칙 기반 답으로 정상 안내한다.
 * 예산을 0 으로 두어 '이미 넘은 상태'를 만들고, LLM 이 불리면 실패하게 한다(네트워크 없음).
 */
const called = vi.hoisted(() => ({ n: 0 }));
vi.mock("@/lib/chat/llm", () => ({
  llmReply: vi.fn(async () => {
    called.n++;
    throw new Error("LLM should not be called over budget");
  }),
}));

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";
process.env.ANTHROPIC_API_KEY = "test-key-not-real";
process.env.CHAT_DAILY_BUDGET_USD = "0";

describe("하루 예산 초과 → 규칙 기반 답", () => {
  it("LLM 으로 갈 질문도 LLM 을 부르지 않고 규칙 기반 답(fallbackReason: daily budget), 오류 없음", async () => {
    const { POST } = await import("@/app/api/chat/route");
    for (const [q, lang, ip] of [["How much is parking at Olympic Park?", "en", "10.1.0.1"], ["공연 끝나고 차랑 지하철 중 뭐가 빨라?", "ko", "10.1.0.2"]] as const) {
      const res = await POST(new Request("http://localhost/api/chat", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify({ lang, messages: [{ role: "user", content: q }] }) }));
      const body = (await res.json()) as { mode: string; fallbackReason?: string; text: string; error?: string };
      expect(res.status).toBe(200);
      expect(body.error).toBeUndefined();
      expect(body.mode).toBe("rules");
      expect(body.fallbackReason).toBe("daily budget");
      expect(body.text.length).toBeGreaterThan(10);
    }
    expect(called.n).toBe(0);
  });
});
