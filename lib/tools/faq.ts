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

/**
 * FAQ 원문(한국어)의 고정 용어 4개 언어 표(2026-12-01) — 다른 언어로 답할 때 할인 대상 같은 목록이 빠지거나
 * 원문에 없는 말("저공해" → "electric")로 바뀌지 않게, 원문에 나온 용어만 이 표의 말로 함께 붙인다. 역·안내센터 이름 표(D-082)와 같은 방식.
 */
export const FAQ_TERMS: { ko: string; en: string; ja: string; zh: string }[] = [
  { ko: "후불제", en: "pay on exit (postpaid)", ja: "後払い制", zh: "后付费制" },
  { ko: "일반승용차", en: "regular passenger car", ja: "一般乗用車", zh: "普通乘用车" },
  { ko: "경차", en: "compact (light) car", ja: "軽自動車", zh: "轻型车(小型车)" },
  { ko: "장애인", en: "people with disabilities", ja: "障害者", zh: "残障人士" },
  { ko: "국가유공자", en: "national merit recipients (veterans)", ja: "国家有功者", zh: "国家有功人员" },
  { ko: "저공해", en: "low-emission vehicle", ja: "低公害車", zh: "低公害车" },
  { ko: "다자녀(3자녀 이상)", en: "families with three or more children", ja: "多子世帯(子ども3人以上)", zh: "多子女家庭(3个及以上子女)" },
  { ko: "다자녀(2자녀)", en: "families with two children", ja: "多子世帯(子ども2人)", zh: "多子女家庭(2个子女)" },
  { ko: "대형차량", en: "large vehicle", ja: "大型車両", zh: "大型车辆" },
  { ko: "25인승 이상", en: "25 or more seats", ja: "25人乗り以上", zh: "25座及以上" },
  { ko: "25톤 이상", en: "25 tons or more", ja: "25トン以上", zh: "25吨及以上" },
];
/** 원문에 나온 고정 용어만 골라 요청 언어로 한 줄(ko 는 빈 문자열) */
export function faqGlossary(answer: string, lang: "ko" | "en" | "ja" | "zh"): string {
  if (lang === "ko") return "";
  const hit = FAQ_TERMS.filter((t) => answer.includes(t.ko));
  if (!hit.length) return "";
  const head = { en: "Key terms in the Korean original — translate with these words and keep every one of them", ja: "韓国語原文の用語 — この訳語を使い、ひとつも省かない", zh: "韩语原文中的用语 — 用以下译法，一个也不要漏" }[lang];
  return `\n${head}: ${hit.map((t) => `${t.ko} = ${t[lang]}`).join(" · ")}`;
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
      ? `${mark}Q. ${best.question}\nA. ${best.answer}${faqGlossary(best.answer, lang)}`
      : L(lang, { ko: "관련 FAQ를 찾지 못했어요. 다른 말로 물어봐 주세요.", en: "No matching FAQ found.", ja: "該当するFAQが見つかりませんでした。", zh: "未找到相关常见问题。" });
    return { data: { query, results: ranked.map((r) => ({ ...r.f, score: r.s })) }, sources: [ds.source], summary, card: "faq" };
  },
});
