import { z } from "zod";
import { adapters } from "@/lib/data";
import { maskPII } from "@/lib/data/mask";
import { parseLostEntries, type LostEntry } from "@/lib/data/lostParse";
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
    const match = (...texts: (string | undefined)[]) => (kws.length ? kws.some((k) => texts.some((t) => (t ?? "").includes(k))) : true);
    const recent = ds.items.filter((i) => !date_from || i.foundDate >= date_from);
    // 공고 본문의 표를 물건 단위로 쪼갠다(lostParse). 검색어는 물건·장소·확인 방법에 적용.
    const entries: (LostEntry & { park: string; postTitle: string; postDate: string })[] = recent
      .flatMap((i) => parseLostEntries(i.detail).map((e) => ({ ...e, park: i.park, postTitle: maskPII(i.item)!, postDate: i.foundDate })))
      .filter((e) => (!date_from || e.date >= date_from) && match(e.item, e.place, e.how))
      .map((e) => ({ ...e, item: maskPII(e.item)!, place: maskPII(e.place), how: maskPII(e.how) }))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 100);
    // 표가 없는 공고(이관 안내 등)와, 검색어가 제목·본문에만 맞는 공고
    const notices = recent
      .filter((i) => parseLostEntries(i.detail).length === 0 && match(i.item, i.detail))
      .map((i) => ({ ...i, item: maskPII(i.item)!, place: maskPII(i.place), detail: maskPII(i.detail?.slice(0, 800)) }))
      .slice(0, 10);
    const hits = recent
      .filter((i) => match(i.item, i.place, i.detail))
      .map((i) => ({ ...i, item: maskPII(i.item)!, place: maskPII(i.place), detail: maskPII(i.detail?.slice(0, 400)) }))
      .slice(0, 30);
    const top = entries[0];
    const summary = L(lang, {
      ko: `'${query}'(검색어: ${kws.join(", ") || "전체"})로 물건 ${entries.length}개를 찾았어요.${top ? ` 가장 최근은 ${top.date} ${top.place ?? ""}에서 주운 ${top.item}이에요(${top.center ?? "안내센터"} 보관${top.contacted ? ", 주인과 연락됨" : ""}).` : ""} 찾으러 갈 때는 보관 안내센터에 문의해 주세요.`,
      en: `'${query}' → searched as [${kws.join(", ") || "all"}]: ${entries.length} items${top ? ` (latest: ${top.date} ${top.item} found at ${top.place ?? ""}, kept at ${top.center ?? "the info center"})` : ""}. Contact the info center to claim it.`,
      ja: `'${query}' → 検索語 [${kws.join(", ") || "全体"}]、${hits.length}件${hits[0] ? `(最新: ${hits[0].foundDate} ${hits[0].item}、${hits[0].place ?? ""})` : ""}。公園管理事務所の遺失物センターへお問い合わせください。`,
      zh: `'${query}' → 搜索词 [${kws.join(", ") || "全部"}]，共 ${hits.length} 件${hits[0] ? `(最新: ${hits[0].foundDate} ${hits[0].item}，${hits[0].place ?? ""})` : ""}。请联系公园管理处失物招领中心。`,
    });
    return { data: { query, keywords: kws, items: hits, entries, notices, total: ds.items.length }, sources: [ds.source], summary, card: "lost" };
  },
});
