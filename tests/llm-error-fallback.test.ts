import Anthropic from "@anthropic-ai/sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Anthropic API 오류(크레딧 소진 400 · 한도·과부하 429 · 인증 401 · 장애 529)일 때 /api/chat 이
 * 오류 화면 대신 규칙 기반 답(같은 도구·저장본)으로 정상 안내하는지. LLM 호출만 가짜로 바꾼다(네트워크 없음).
 * 조직 월 지출 한도(Anthropic Console)에 닿아도 API 가 오류를 돌려주므로 같은 경로를 탄다.
 */
const llm = vi.hoisted(() => ({ fail: null as null | (() => never) }));
vi.mock("@/lib/chat/llm", () => ({
  llmReply: vi.fn(async () => {
    if (llm.fail) llm.fail();
    throw new Error("not set");
  }),
}));

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";
process.env.ANTHROPIC_API_KEY = "test-key-not-real";

const apiError = (status: number, message: string) => () => {
  throw Anthropic.APIError.generate(status, { type: "error", error: { type: "invalid_request_error", message } }, message, new Headers());
};

const ask = async (q: string, lang: "ko" | "en", ip: string) => {
  const { POST } = await import("@/app/api/chat/route");
  const res = await POST(new Request("http://localhost/api/chat", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify({ lang, messages: [{ role: "user", content: q }] }) }));
  return { status: res.status, body: (await res.json()) as { text: string; mode: string; fallbackReason?: string; tools: string[]; error?: string } };
};

describe("LLM API 오류 → 규칙 기반 답으로 정상 안내", () => {
  beforeEach(() => {
    llm.fail = null;
  });

  const cases: [number, string][] = [
    [400, "Your credit balance is too low to access the Anthropic API."],
    [429, "rate_limit_error"],
    [401, "invalid x-api-key"],
    [529, "overloaded_error"],
  ];
  for (const [status, msg] of cases) {
    it(`API ${status}: 200 으로 규칙 기반 답, 오류 문구 없음`, async () => {
      llm.fail = apiError(status, msg);
      // 요금 질문은 배포 라우팅에서 LLM 으로 가는 질문이다(D-089) — 실패하면 규칙 경로가 FAQ 로 답해야 한다
      const r = await ask("How much is parking at Olympic Park?", "en", `10.0.0.${status % 250}`);
      expect(r.status).toBe(200);
      expect(r.body.error).toBeUndefined();
      expect(r.body.mode).toBe("rules");
      expect(r.body.fallbackReason).toBe(`anthropic ${status}`);
      expect(r.body.tools).toEqual(["search_faq"]);
      expect(r.body.text).toMatch(/600원/);
      expect(r.body.text).not.toMatch(/credit|rate_limit|x-api-key|overloaded/i);
    });
  }

  it("API 가 아닌 예외(네트워크 등)도 규칙 기반 답", async () => {
    llm.fail = () => {
      throw new Error("socket hang up");
    };
    const r = await ask("공연 끝나고 차랑 지하철 중 뭐가 빨라?", "ko", "10.0.1.1");
    expect(r.status).toBe(200);
    expect(r.body.mode).toBe("rules");
    expect(r.body.fallbackReason).toBe("llm error");
    expect(r.body.text.length).toBeGreaterThan(10);
  });
});
