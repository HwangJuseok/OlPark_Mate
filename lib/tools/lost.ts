import { z } from "zod";
import { adapters } from "@/lib/data";
import { maskPII } from "@/lib/data/mask";
import { toKoreanKeywords } from "@/lib/lexicon";
import { LangSchema } from "./events";
import { defineTool, L } from "./types";

export const searchLostItems = defineTool({
  name: "search_lost_items",
  title: "유실물 검색",
  description:
    "올림픽공원·미사경정공원 유실물을 검색합니다. 영어·일본어·중국어 질의는 한국어 품명 키워드로 변환해 검색합니다. Multilingual lost & found search (query is mapped to Korean item names).",
  input: z.object({
    query: z.string().describe("찾는 물건 (any language), 예: 지갑 / wallet / 財布 / 钱包"),
    date_from: z.string().optional().describe("YYYY-MM-DD 이후 습득분"),
    lang: LangSchema,
  }),
  async run({ query, date_from, lang }) {
    const ds = await adapters.lostItems.load();
    const kws = toKoreanKeywords(query).filter((k) => !["분실", "공연"].includes(k));
    const hits = ds.items
      .filter((i) => !date_from || i.foundDate >= date_from)
      .filter((i) => (kws.length ? kws.some((k) => i.item.includes(k) || (i.place ?? "").includes(k) || (i.detail ?? "").includes(k)) : true))
      .map((i) => ({ ...i, item: maskPII(i.item)!, place: maskPII(i.place), detail: maskPII(i.detail?.slice(0, 400)) }))
      .slice(0, 30);
    const summary = L(lang, {
      ko: `'${query}'(검색어: ${kws.join(", ") || "전체"})로 ${hits.length}건을 찾았어요.${hits[0] ? ` 가장 최근은 ${hits[0].foundDate} ${hits[0].place ?? ""}에서 주운 ${hits[0].item}이에요.` : ""} 찾으러 갈 때는 해당 공원 관리사무소 유실물센터에 문의해 주세요.`,
      en: `'${query}' → searched as [${kws.join(", ") || "all"}]: ${hits.length} items${hits[0] ? ` (latest: ${hits[0].foundDate} ${hits[0].item} at ${hits[0].place ?? ""})` : ""}. Contact the park lost & found office.`,
      ja: `'${query}' → 検索語 [${kws.join(", ") || "全体"}]、${hits.length}件${hits[0] ? `(最新: ${hits[0].foundDate} ${hits[0].item}、${hits[0].place ?? ""})` : ""}。公園管理事務所の遺失物センターへお問い合わせください。`,
      zh: `'${query}' → 搜索词 [${kws.join(", ") || "全部"}]，共 ${hits.length} 件${hits[0] ? `(最新: ${hits[0].foundDate} ${hits[0].item}，${hits[0].place ?? ""})` : ""}。请联系公园管理处失物招领中心。`,
    });
    return { data: { query, keywords: kws, items: hits, total: ds.items.length }, sources: [ds.source], summary, card: "lost" };
  },
});
