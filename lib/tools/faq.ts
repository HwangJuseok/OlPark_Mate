import { z } from "zod";
import { adapters } from "@/lib/data";
import type { FaqItem } from "@/lib/data/types";
import { toKoreanKeywords } from "@/lib/lexicon";
import { defineTool, L } from "./types";
import { LangSchema } from "./events";

/** 한국어 2-gram 겹침 + 사전 키워드 가중치로 FAQ 점수 계산 (형태소 분석기 없이 동작) */
function grams(s: string) {
  const t = s.replace(/\s+/g, "");
  const g = new Set<string>();
  for (let i = 0; i < t.length - 1; i++) g.add(t.slice(i, i + 2));
  return g;
}

export function scoreFaq(query: string, items: FaqItem[]) {
  const kws = toKoreanKeywords(query);
  const qg = grams(query + " " + kws.join(" "));
  return items
    .map((f) => {
      const fg = grams(f.question);
      let s = 0;
      qg.forEach((g) => fg.has(g) && (s += 1));
      kws.forEach((k) => {
        if (f.question.includes(k)) s += 3;
        else if (f.answer.includes(k)) s += 1;
      });
      // 미사경정공원 질문은 질의에 '미사'가 없으면 감점 (올림픽공원 중심 서비스)
      if (/미사/.test(f.question) && !/미사|misa/i.test(query)) s -= 2;
      return { f, s };
    })
    .filter((x) => x.s >= 3)
    .sort((a, b) => b.s - a.s);
}

export const searchFaq = defineTool({
  name: "search_faq",
  title: "자주 묻는 질문 검색",
  description:
    "한국체육산업개발 자주 묻는 질문(FAQ)에서 관련 답변을 찾습니다 (주차·이용시간·화장실·반려견·자전거·드론 등). Search the official FAQ (Korean source; multilingual queries supported).",
  input: z.object({ query: z.string(), lang: LangSchema }),
  async run({ query, lang }) {
    const ds = await adapters.faq.load();
    const ranked = scoreFaq(query, ds.items).slice(0, 3);
    const best = ranked[0]?.f;
    // FAQ 원천은 한국어뿐이다. 다른 언어 요청에는 번역을 지어내지 않고 원문 앞에 '공식 FAQ · 한국어 원문' 표시를 붙인다(F-12, M-34)
    const mark = { ko: "", en: "(Official FAQ — Korean original)\n", ja: "(公式FAQ・韓国語原文)\n", zh: "(官方常见问题·韩语原文)\n" }[lang];
    const summary = best
      ? `${mark}Q. ${best.question}\nA. ${best.answer}`
      : L(lang, { ko: "관련 FAQ를 찾지 못했어요. 다른 말로 물어봐 주세요.", en: "No matching FAQ found.", ja: "該当するFAQが見つかりませんでした。", zh: "未找到相关常见问题。" });
    return { data: { query, results: ranked.map((r) => ({ ...r.f, score: r.s })) }, sources: [ds.source], summary, card: "faq" };
  },
});
