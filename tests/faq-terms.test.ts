import { describe, expect, it } from "vitest";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";

/**
 * 다국어 FAQ 요금 답(2026-12-01): production en 답에서 '다자녀(3자녀 이상) 50%'가 빠지고 '저공해'가 "Electric"으로 옮겨졌다.
 * FAQ 도구가 원문(한국어)과 함께 원문에 나온 고정 용어만 4개 언어 표(FAQ_TERMS)의 말로 붙이는지 확인한다.
 * 금액·비율은 원문 그대로 들어 있어야 하고(600·1200·50%·25%), 할인 대상 용어(저공해·다자녀 3자녀 이상)가 빠지지 않아야 한다.
 */
const CASES = [
  { lang: "en", q: "What does parking cost at Olympic Park, and who gets a discount?", lowEm: "low-emission vehicle", three: "families with three or more children" },
  { lang: "ja", q: "オリンピック公園の駐車料金と割引対象を教えてください", lowEm: "低公害車", three: "多子世帯(子ども3人以上)" },
  { lang: "zh", q: "奥林匹克公园停车费是多少？哪些车可以打折？", lowEm: "低公害车", three: "多子女家庭(3个及以上子女)" },
] as const;

describe("FAQ 요금 답: 금액·비율·할인 대상이 빠지지 않는다(en·ja·zh)", () => {
  for (const c of CASES) {
    it(`${c.lang}: 원문 600·1200·50%·25% + 저공해·다자녀(3자녀 이상) 용어`, async () => {
      const { ruleBasedReply } = await import("@/lib/chat/fallback");
      const r = await ruleBasedReply(c.q, c.lang);
      expect(r.tools).toEqual(["search_faq"]);
      const t = r.text;
      for (const n of ["600원", "1200원", "50%", "25%"]) expect(t, n).toContain(n);
      expect(t).toContain(`저공해 = ${c.lowEm}`);
      expect(t).toContain(`다자녀(3자녀 이상) = ${c.three}`);
      expect(t).toContain("다자녀(2자녀)");
      expect(t).not.toMatch(/electric|電気|电动/i);
    });
  }

  it("한국어 답에는 용어 줄을 붙이지 않는다", async () => {
    const { faqGlossary } = await import("@/lib/tools/faq");
    expect(faqGlossary("경차 저공해 50%", "ko")).toBe("");
    expect(faqGlossary("관련 없는 답", "en")).toBe("");
  });
});
