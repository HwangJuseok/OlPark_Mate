import { z } from "zod";
import { adapters } from "@/lib/data";
import { maskPII } from "@/lib/data/mask";
import { parseLostEntries, type LostEntry } from "@/lib/data/lostParse";
import { lostStatus, lostSummary } from "@/lib/data/lostStatus";
import { buildTransfers, isTransferNotice, latestTransfer, type LostTransfer } from "@/lib/data/lostTransfer";
import { toKoreanKeywords } from "@/lib/lexicon";
import { nowKST } from "@/lib/time";
import { DateArg } from "./args";
import { LangSchema } from "./events";
import { lostCenterLabel, lostItemLabel } from "@/lib/i18n/labels";
import { defineTool, koOriginal, L } from "./types";

const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const POLICE: Record<string, { en: string; ja: string; zh: string }> = {
  송파경찰서: { en: "Songpa Police Station", ja: "松坡警察署", zh: "松坡警察署" },
  경찰서: { en: "the police", ja: "警察署", zh: "警察署" },
};
const police = (name: string, lang: "ko" | "en" | "ja" | "zh") => (lang === "ko" ? name : (POLICE[name] ?? POLICE["경찰서"])[lang]);
/** 품명(자유 텍스트): 범주가 잡히면 "Wallet (카드지갑)"처럼 범주 번역 + 원문, 못 잡으면 원문에 '원문(한국어)' 표시 — 번역을 지어내지 않는다(F-12) */
const itemName = (item: string, lang: "ko" | "en" | "ja" | "zh") => {
  const l = lostItemLabel(item, lang);
  return l.categorized ? l.text : koOriginal(item, lang);
};

/** 한 물건의 보관 상태 문구(요약용, 4개 언어). 화면 문구(messages.lost.status*)와 같은 뜻 */
function stateText(e: { date: string; contacted?: boolean; center?: string }, transfers: LostTransfer[], nowMs: number, lang: "ko" | "en" | "ja" | "zh") {
  const r = lostStatus(e, transfers, nowMs);
  if (r.status === "contacted") return L(lang, { ko: "주인과 연락됨", en: "owner contacted", ja: "持ち主に連絡済み", zh: "已联系失主" });
  if (r.status === "transferred")
    return L(lang, {
      ko: `${r.transfer!.on} ${r.transfer!.police}로 이관됨`,
      en: `transferred to ${police(r.transfer!.police, "en")} on ${r.transfer!.on}`,
      ja: `${r.transfer!.on} ${police(r.transfer!.police, "ja")}へ移管済み`,
      zh: `已于 ${r.transfer!.on} 移交${police(r.transfer!.police, "zh")}`,
    });
  if (r.status === "held")
    return L(lang, {
      ko: `${e.center ?? "안내센터"} 보관 중, 이관 예정`,
      en: `kept at the ${lostCenterLabel(e.center, "en") ?? "info center"}, to be transferred to the police`,
      ja: `${lostCenterLabel(e.center, "ja") ?? "案内センター"}で保管中(移管予定)`,
      zh: `${lostCenterLabel(e.center, "zh") ?? "服务中心"}保管中(待移交)`,
    });
  return L(lang, { ko: "보관 위치 확인 필요", en: "storage location needs checking", ja: "保管場所は要確認", zh: "保管地点需确认" });
}

export const searchLostItems = defineTool({
  name: "search_lost_items",
  title: "유실물 검색",
  description:
    "올림픽공원·미사경정공원 유실물을 검색합니다. 영어·일본어·중국어 질의는 한국어 품명 키워드로 변환해 검색합니다. Multilingual lost & found search (query is mapped to Korean item names).",
  input: z.object({
    query: z.string().describe("찾는 물건 (any language), 예: 지갑 / wallet / 財布 / 钱包"),
    date_from: DateArg.optional().describe("YYYY-MM-DD 이후 습득분"),
    lang: LangSchema,
  }),
  async run({ query, date_from, lang }) {
    const ds = await adapters.lostItems.load();
    const kws = toKoreanKeywords(query).filter((k) => !["분실", "공연"].includes(k));
    const match = (...texts: (string | undefined)[]) => (kws.length ? kws.some((k) => texts.some((t) => (t ?? "").includes(k))) : true);
    const recent = ds.items.filter((i) => !date_from || i.foundDate >= date_from);
    // 이관 기록: 공고 전체(검색어·날짜와 무관)의 이관 안내 문장에서(D-080). 물건의 보관 상태는 이것으로만 판정한다
    const transfers = buildTransfers(ds.items);
    const nowMs = nowKST().getTime() - 9 * 3600e3; // nowKST 는 KST 벽시계를 UTC 필드에 담은 값 → 실제 시각(ms)으로
    // 공고 본문의 표를 물건 단위로 쪼갠다(lostParse). 검색어는 물건·장소·확인 방법에 적용.
    const entries: (LostEntry & { park: string; postTitle: string; postDate: string })[] = recent
      .flatMap((i) => parseLostEntries(i.detail).map((e) => ({ ...e, park: i.park, postTitle: maskPII(i.item)!, postDate: i.foundDate })))
      .filter((e) => (!date_from || e.date >= date_from) && match(e.item, e.place, e.how))
      .map((e) => ({ ...e, item: maskPII(e.item)!, place: maskPII(e.place), how: maskPII(e.how) }))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 100);
    // notices: 이관 안내 글 전부(최신순 — 물건의 보관 상태를 판정하는 근거라 검색어·날짜와 무관하게 앞에 둔다)
    //          + 표가 없는 그 밖의 공고와 검색어가 제목·본문에만 맞는 공고 10건까지
    const shape = (i: (typeof ds.items)[number]) => ({ ...i, item: maskPII(i.item)!, place: maskPII(i.place), detail: maskPII(i.detail?.slice(0, 800)) });
    const transferNotices = ds.items.filter((i) => isTransferNotice(i.item)).map(shape);
    const notices = [
      ...transferNotices,
      ...recent
        .filter((i) => !isTransferNotice(i.item) && parseLostEntries(i.detail).length === 0 && match(i.item, i.detail))
        .map(shape)
        .slice(0, 10),
    ];
    const hits = recent
      .filter((i) => match(i.item, i.place, i.detail))
      .map((i) => ({ ...i, item: maskPII(i.item)!, place: maskPII(i.place), detail: maskPII(i.detail?.slice(0, 400)) }))
      .slice(0, 30);
    const top = entries[0];
    const c = lostSummary(entries, transfers, nowMs);
    const last = latestTransfer(transfers);
    const kw = kws.join(", ");
    const q = query.length > 60 ? `${query.slice(0, 60)}…` : query; // 요약에 되풀이하는 검색어는 60자까지(아주 긴 입력을 그대로 되돌려 주지 않는다)
    const counts = L(lang, {
      ko: `안내센터 보관 ${c.held} · 경찰서 이관 ${c.transferred} · 확인 필요 ${c.check}${c.contacted ? ` · 주인 연락됨 ${c.contacted}` : ""}`,
      en: `at the park info centers ${c.held} · transferred to the police ${c.transferred} · needs checking ${c.check}${c.contacted ? ` · owner contacted ${c.contacted}` : ""}`,
      ja: `案内センター保管 ${c.held} · 警察へ移管 ${c.transferred} · 要確認 ${c.check}${c.contacted ? ` · 持ち主に連絡済み ${c.contacted}` : ""}`,
      zh: `服务中心保管 ${c.held} · 已移交警察 ${c.transferred} · 需确认 ${c.check}${c.contacted ? ` · 已联系失主 ${c.contacted}` : ""}`,
    });
    const period = last ? `${md(last.from)}~${md(last.to)}` : "";
    const lastLine = last
      ? L(lang, {
          ko: ` 가장 최근 이관: ${last.on}에 ${period} 접수분이 ${last.police}로 넘어갔어요.`,
          en: ` Latest transfer: items received ${period} went to ${police(last.police, "en")} on ${last.on}.`,
          ja: ` 直近の移管: ${period} 受付分は ${last.on} に${police(last.police, "ja")}へ移管されました。`,
          zh: ` 最近一次移交: ${period} 受理的物品已于 ${last.on} 移交${police(last.police, "zh")}。`,
        })
      : "";
    const guide = L(lang, {
      ko: " 이관된 물건은 경찰민원24 '습득물 검색'에서, 안내센터에 있는 물건은 접수한 안내센터(평화의 광장 02-2180-3564~5 · 만남의 광장 02-2180-3566)에서 확인해 주세요. 공연장 안에서 잃어버린 물건은 안내센터가 보관하지 않아 공연 기획사에 문의해야 해요.",
      en: " Look up transferred items on the Korean police lost-and-found site (minwon24.police.go.kr — site name in Korean: 경찰민원24, menu '습득물 검색' = found items search); for items still at the park, call the info center that received them (Peace Plaza info center 02-2180-3564~5 · Mannam Plaza info center 02-2180-3566). Items lost inside a concert venue are not kept by the info centers — ask the show's organizer.",
      ja: " 移管済みの物は韓国警察の拾得物サイト(minwon24.police.go.kr — 韓国語のサイト名: 경찰민원24、メニュー「습득물 검색」= 拾得物検索)で、公園に残っている物は受け付けた案内センター(平和の広場 案内センター 02-2180-3564~5 · 出会いの広場 案内センター 02-2180-3566)へお問い合わせください。公演会場内での落とし物は案内センターでは保管しないため、公演の主催者にお問い合わせください。",
      zh: " 已移交的物品请在韩国警察的拾得物网站查询(minwon24.police.go.kr — 韩语网站名: 경찰민원24，菜单“습득물 검색”= 拾得物查询)，仍在公园的物品请联系受理的服务中心(和平广场服务中心 02-2180-3564~5 · 相逢广场服务中心 02-2180-3566)。演出场馆内遗失的物品不由服务中心保管，请联系演出主办方。",
    });
    const summary =
      L(lang, {
        ko: `'${q}'(검색어: ${kw || "전체"})로 물건 ${entries.length}개를 찾았어요(${counts}).${top ? ` 가장 최근은 ${top.date} ${top.place ?? ""}에서 주운 ${top.item}이에요(${stateText(top, transfers, nowMs, "ko")}).` : ""}`,
        en: `'${q}' → searched as [${kw || "all"}]: ${entries.length} items (${counts})${top ? `. Latest: ${top.date} ${itemName(top.item, "en")}${top.place ? `, found at ${koOriginal(top.place, "en")}` : ""} (${stateText(top, transfers, nowMs, "en")})` : ""}.`,
        ja: `'${q}' → 検索語 [${kw || "全体"}]、物 ${entries.length}件(${counts})${top ? `。最新: ${top.date} ${itemName(top.item, "ja")}${top.place ? `、拾得場所 ${koOriginal(top.place, "ja")}` : ""}(${stateText(top, transfers, nowMs, "ja")})` : ""}。`,
        zh: `'${q}' → 搜索词 [${kw || "全部"}]，物品 ${entries.length} 件(${counts})${top ? `。最新: ${top.date} ${itemName(top.item, "zh")}${top.place ? `，拾得地点 ${koOriginal(top.place, "zh")}` : ""}(${stateText(top, transfers, nowMs, "zh")})` : ""}。`,
      }) +
      lastLine +
      guide;
    // LLM 에 넘길 간추린 보기: 물건 15개(품명·장소는 원문 + 그 언어의 범주·상태·안내센터 이름)와 집계. 공고 원문 전체는 넘기지 않는다(잘려서 일부만 보이던 문제, F-08)
    const llm = {
      query,
      keywords: kws,
      totalItems: entries.length,
      counts: c,
      latestTransfer: last ? { from: last.from, to: last.to, on: last.on, police: police(last.police, lang) } : undefined,
      note: "item and place are free text from the Korean notices: quote them as given (Korean) and do not translate or transliterate them; itemLabel/status/center are already in the reply language",
      items: entries.slice(0, 15).map((e) => ({ date: e.date, item: e.item, itemLabel: lang === "ko" ? undefined : itemName(e.item, lang), place: e.place, status: stateText(e, transfers, nowMs, lang), center: lostCenterLabel(e.center, lang) })),
    };
    return { data: { query, keywords: kws, items: hits, entries, notices, total: ds.items.length }, sources: [ds.source], summary, card: "lost", llm };
  },
});
