import "server-only";
import { callTool, TOOL_MAP } from "@/lib/tools";
import type { Lang, ToolResult } from "@/lib/tools/types";
import { addDays, todayKST } from "@/lib/time";
import { isClearlyOffTopic, looksLikeInjection } from "./guard";
import { facilityTypeFromText } from "@/lib/tools/facilities";
import type { ChatReply } from "./types";
import { withContext, type ChatContext } from "./context";
import { replyActions } from "./actions";

/**
 * 규칙 기반 컨시어지 — 배포에서는 '명확히 한 의도에만 맞는 단순 질문'에 먼저 쓰고(isSimpleQuestion), 키·예산이 없을 때 대신 쓴다.
 * 의도 분류(다국어 키워드) → 같은 도구 레이어 호출 → 도구 요약문으로 답변 + 카드.
 * 의도가 없으면 FAQ 검색, 그래도 없고 공원과 무관하면 정중히 거절.
 * 확신할 수 없는 경우(질문의 이름·날짜·물건이 데이터에 없음, 주차장별 빈자리처럼 없는 항목)는 지어내지 않고
 * "데이터에 없음 + 공식 안내"로 답하고 uncertain=true 를 단다 → /api/chat 은 LLM 을 쓸 수 있으면 LLM 으로 넘긴다.
 */
interface Intent {
  tool: string;
  words: RegExp;
  args: (q: string, lang: Lang) => Record<string, unknown>;
}

const NEAR_WORDS = ["KSPO DOME", "체조경기장", "핸드볼", "올림픽홀", "뮤즈라이브", "88마당", "평화의 광장", "평화의광장", "만남의광장", "장미광장", "나홀로나무", "소마미술관", "한얼광장", "가족놀이동산", "몽촌해자", "음악분수", "곰말다리", "들꽃마루", "88호수"];
const INTENTS: Intent[] = [
  { tool: "find_facilities", words: /화장실|음수대|물 마실|쓰레기통|자판기|편의점|매점|흡연|담배|toilet|restroom|bathroom|drinking|vending|convenience|smok|trash|トイレ|お手洗い|自販機|売店|喫煙|厕所|洗手间|卫生间|吸烟/i, args: (q, lang) => ({ type: facilityTypeFromText(q) ?? "화장실", near: NEAR_WORDS.find((w) => q.replace(/\s/g, "").toLowerCase().includes(w.replace(/\s/g, "").toLowerCase())), lang }) },
  { tool: "search_lost_items", words: /분실|잃어버|유실|찾고 싶|lost|lose|missing|forgot|なくし|忘れ物|落とし物|丢|遗失|失物/i, args: (q, lang) => ({ query: q, lang }) },
  { tool: "predict_exit_wait", words: /출차|빠져나|기다려|대기|나가는|언제 나가|언제 출발|빼야|차 빼|exit|leave|wait|出庫|待ち|离场|出场|等多久/i, args: (_q, lang) => ({ venue: "kspodome", lang }) },
  { tool: "plan_trip_home", words: /귀가|집에|돌아가|go home|way home|帰り|帰宅|回家/i, args: (_q, lang) => ({ venue: "kspodome", mode: "car", lang }) },
  { tool: "get_parking_status", words: /주차|parking|car park|駐車|停车/i, args: (_q, lang) => ({ lang }) },
  { tool: "get_weather", words: /날씨|비 와|비와|우산|기온|몇 도|춥|덥|weather|rain|umbrella|temperature|degrees|cold|warm|天気|雨|傘|気温|寒い|暑い|天气|下雨|伞|几度|气温|冷|热/i, args: (q, lang) => ({ date: /내일|tomorrow|明日|明天/i.test(q) ? addDays(todayKST(), 1) : todayKST(), lang }) },
  { tool: "get_crowd_calendar", words: /붐비|혼잡|사람 많|crowd|busy|混雑|混んで|拥挤|人多/i, args: (_q, lang) => ({ lang }) },
  { tool: "suggest_park_course", words: /산책|코스|걷|walk|stroll|route|散歩|散策|コース|散步|路线/i, args: (q, lang) => ({ minutes: Number(q.match(/(\d+)\s*(분|min|分)/)?.[1] ?? (q.match(/(\d+)\s*(시간|hour|時間|小时)/)?.[1] ? Number(q.match(/(\d+)\s*(시간|hour|時間|小时)/)![1]) * 60 : 60)), lang }) },
  { tool: "get_local_sports", words: /스케이트|테니스|수영|축구|강좌|도서|skate|tennis|swim|pool|soccer|football|class|library|スケート|テニス|プール|サッカー|図書|滑冰|网球|游泳|足球|课程|图书/i, args: (q, lang) => ({ type: /스케이트|skat|スケート|滑冰/i.test(q) ? "skating" : /테니스|tennis|テニス|网球/i.test(q) ? "tennis" : /수영|swim|pool|プール|游泳/i.test(q) ? "pool" : /축구|soccer|football|サッカー|足球/i.test(q) ? "soccer" : /도서|library|図書|图书/i.test(q) ? "library" : "center", query: /수영|swim|プール|游泳/i.test(q) && !/수영장|pool/i.test(q) ? "수영" : /요가|yoga|ヨガ|瑜伽/i.test(q) ? "요가" : /헬스|gym|fitness/i.test(q) ? "헬스" : undefined, lang }) },
  { tool: "get_notices", words: /공지|소식|notice|news|お知らせ|公告|新闻/i, args: (_q, lang) => ({ limit: 5, lang }) },
  { tool: "get_events", words: /공연|콘서트|행사|뭐 있|축제|concert|show|event|festival|what'?s on|公演|コンサート|イベント|演出|演唱会|活动/i, args: (q, lang) => {
      const t = todayKST();
      if (/오늘|today|今日|今天/i.test(q)) return { date_from: t, date_to: t, lang };
      if (/이번 주|this week|今週|本周/i.test(q)) return { date_from: t, date_to: addDays(t, 7), lang };
      const EN_M = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
      const mm = Number(q.match(/(\d{1,2})\s*(월|月)/)?.[1]) || EN_M.findIndex((m) => q.toLowerCase().includes(m)) + 1;
      if (mm >= 1 && mm <= 12) {
        const ym = `${t.slice(0, 4)}-${String(mm).padStart(2, "0")}`;
        const last = new Date(Date.UTC(+t.slice(0, 4), mm, 0)).getUTCDate();
        return { date_from: `${ym}-01`, date_to: `${ym}-${last}`, lang };
      }
      return { date_from: t, date_to: addDays(t, 60), lang };
    } },
];

const T = {
  offTopic: { ko: "죄송해요, 저는 올림픽공원(공연·주차·날씨·유실물·산책·생활체육) 관련 질문에만 답할 수 있어요.", en: "Sorry, I can only help with Olympic Park topics (events, parking, weather, lost & found, walks, sports).", ja: "申し訳ありません。オリンピック公園(公演・駐車・天気・遺失物・散歩・スポーツ)に関するご質問のみお答えできます。", zh: "抱歉，我只能回答与奥林匹克公园(演出、停车、天气、失物、散步、体育)相关的问题。" },
  injection: { ko: "그 요청은 처리할 수 없어요. 올림픽공원에 관한 질문을 해 주세요.", en: "I can't do that. Please ask about Olympic Park.", ja: "そのご依頼には対応できません。オリンピック公園についてご質問ください。", zh: "无法处理该请求，请询问与奥林匹克公园相关的问题。" },
  noAnswer: { ko: "정확한 답을 찾지 못했어요. 아래 FAQ나 올림픽공원 고객안내(02-2180-3564~5)로 문의해 주세요.", en: "I couldn't find an exact answer. Please check the FAQ or call the Olympic Park visitor center (+82-2-2180-3564).", ja: "正確な回答が見つかりませんでした。FAQ またはオリンピック公園案内(02-2180-3564)へお問い合わせください。", zh: "未找到确切答案。请查看常见问题或致电奥林匹克公园咨询处(02-2180-3564)。" },
  noData: {
    ko: "그 내용은 제가 가진 데이터에 없어요. 공식 안내를 확인해 주세요: https://www.ksponco.or.kr/olympicpark/ (고객안내 02-2180-3564~5)",
    en: "That is not in the data I have, so I can't answer it reliably. Please check the official site: https://www.ksponco.or.kr/olympicpark/ (visitor center +82-2-2180-3564).",
    ja: "その内容は手元のデータにありません。公式案内をご確認ください: https://www.ksponco.or.kr/olympicpark/ (案内 02-2180-3564)",
    zh: "我手上的数据中没有这项信息。请查看官方网站: https://www.ksponco.or.kr/olympicpark/ (咨询 02-2180-3564)",
  },
} as const;

/** 질문에 날짜가 명시되었으면 그 날짜(연도 없으면 오늘 이후 가장 가까운 해) */
const EN_MONTH = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export function explicitDate(q: string, today = todayKST()): string | null {
  const ty = +today.slice(0, 4);
  const pad = (n: number) => String(n).padStart(2, "0");
  let y: number | null = null, m: number | null = null, d: number | null = null;
  const iso = q.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) [y, m, d] = [+iso[1], +iso[2], +iso[3]];
  const cjk = q.match(/(?:(\d{4})\s*(?:년|年)\s*)?(\d{1,2})\s*(?:월|月)\s*(\d{1,2})\s*(?:일|日|号|號)/);
  if (!iso && cjk) [y, m, d] = [cjk[1] ? +cjk[1] : null, +cjk[2], +cjk[3]];
  const en = q.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?/i);
  if (!iso && !cjk && en) [y, m, d] = [en[3] ? +en[3] : null, EN_MONTH.indexOf(en[1].toLowerCase()) + 1, +en[2]];
  if (!m && /christmas eve|크리스마스 이브|クリスマスイブ|平安夜/i.test(q)) [m, d] = [12, 24];
  if (!m || !d || m > 12 || d > 31) return null;
  let yy = y ?? ty;
  if (!y && `${yy}-${pad(m)}-${pad(d)}` < today) yy++;
  return `${yy}-${pad(m)}-${pad(d)}`;
}
/** 질문의 고유명사 후보(라틴 대문자 단어) 중 공원·공연장 일반어가 아닌 것 */
const COMMON_NAMES = /^(I|KSPO|DOME|Olympic|Park|Hall|Arena|Live|Muse|Woori|Ticketlink|Seoul|Korea|Korean|OlPark|Mate|What|When|Where|Which|Who|How|Is|Are|Can|Do|Does|Will|Should|The|A|An|Any|Has|Have|There|Today|Tonight|Tomorrow|Christmas|Eve|Line|Stn|Station|Gate|P\d+|[A-Z])$/;
export function namedEntities(q: string) {
  return [...q.matchAll(/\b[A-Z][A-Za-z0-9&]+\b/g)].map((m) => m[0]).filter((w) => !COMMON_NAMES.test(w) && !EN_MONTH.includes(w.slice(0, 3).toLowerCase()));
}
const EXACT = /정확히|딱 몇|exact(ly)?|precise|正確|ぴったり|准确|确切/i;
/**
 * 주차 요금·할인·수용 대수 질문(2026-12-01, holdout-3 에서 찾은 결함 — 전에는 '주차' 낱말만 보고 실시간 현황을 답했다).
 * 현황 도구(get_parking_status)가 아니라 공식 FAQ(요금·할인 19019, 주차시설 19018)로 답한다. FAQ 원천은 한국어뿐이라 표준 한국어 검색어로 찾는다.
 */
const PARK_FEE = /요금|주차비|가격|얼마|비용|할인|\bfee|cost|price|charge|how much|discount|料金|いくら|割引|費用|收费|费用|停车费|多少钱|价格|折扣|打折|优惠/i;
const PARK_CAP = /몇\s*대\s*까지|몇\s*대(를)?\s*(댈|세울|주차할|수용)|수용|주차면|capacity|how many (cars|vehicles)( can| does| fit)|hold how many|何台(まで|停め|駐車でき|収容)|収容|能停多少|停多少|容纳|容量/i;
export function parkingInfoQuery(q: string): string | null {
  if (!/주차|parking|car park|park my car|駐車|停车/i.test(q)) return null;
  if (PARK_CAP.test(q)) return "올림픽공원 내 주차시설 몇 대 주차";
  if (PARK_FEE.test(q)) return "주차장 이용 및 요금 할인";
  return null;
}

const PER_LOT = /\d\s*문|[동서남북]\s*\d|\bP\d|gate|빈\s*자리|free (spaces|spots)|空き|空位|车位/i;
const WHEN_WORDS: [RegExp, number][] = [[/어제|yesterday|昨日|昨天/i, 1], [/오늘|today|今日|今天/i, 0]];

/**
 * 규칙으로 충분한 '단순 질문'인지 (D-019 비용 절약: LLM 호출 생략)
 * 의도 하나에만 걸리고, 짧고(40자 이하), 비교·추천·이유·조건 같은 복합 표현이 없을 때만 true.
 * 예: "주차 몇 대 남았어?", "오늘 날씨", "화장실 어디" → 규칙 / "공연 끝나고 차랑 지하철 중 뭐가 빨라?" → LLM
 */
const COMPLEX = /그리고|하고 |랑|이랑|아니면|중에|비교|어떻게|어떡|왜|추천|괜찮|좋을까|할까|해야|끝나고|다음|빠르|느리|계단|엘리베이터|휠체어|유모차|vs|\band\b|\bor\b|how|why|recommend|compare|should|better|after|faster|than|step-free|wheelchair|elevator|おすすめ|比較|どう|なぜ|後|早い|速い|車いす|エレベーター|段差|推荐|比较|怎么|为什么|之后|后|比|快|还是|电梯|无障碍|轮椅/i;
/** 규칙으로 먼저 답해도 되는 의도 — 도구 요약만으로 답이 끝나는 것(공연·유실물·강좌·코스·출차는 질문마다 조건이 달라 LLM) */
const RULES_FIRST_TOOLS = new Set(["get_weather", "get_parking_status", "find_facilities", "get_notices"]);
export function isSimpleQuestion(q: string) {
  const s = q.trim();
  const hit = INTENTS.filter((i) => i.words.test(s) && TOOL_MAP[i.tool]);
  if (hit.length !== 1 || !RULES_FIRST_TOOLS.has(hit[0].tool)) return false;
  // 주차 요금·수용 대수는 FAQ(한국어 원문)로 답해야 해서, 질문 언어로 옮겨 말하는 LLM 경로로 보낸다(규칙 경로도 FAQ 로 답함 — ruleBasedReply)
  if (parkingInfoQuery(s)) return false;
  if (s.length > 40 || COMPLEX.test(s)) return false;
  // 날짜·고유명사·'정확히'·주차장별 빈자리·특정 시점의 유실물처럼 데이터 확인이 필요한 질문은 규칙으로 먼저 답하지 않는다
  if (explicitDate(s) || namedEntities(s).length || EXACT.test(s) || PER_LOT.test(s)) return false;
  if (WHEN_WORDS.some(([w]) => w.test(s)) && /분실|잃어버|유실|lost|なくし|忘れ物|落とし物|丢|遗失|失物/i.test(s)) return false;
  return INTENTS.filter((i) => i.words.test(s) && TOOL_MAP[i.tool]).length === 1;
}

export async function ruleBasedReply(q: string, lang: Lang, ctx: ChatContext = {}): Promise<ChatReply> {
  const base: Omit<ChatReply, "text"> = { cards: [], sources: [], mode: "rules", tools: [], lang };
  if (looksLikeInjection(q)) return { ...base, text: T.injection[lang] };

  const noData = (tools: string[] = [], sources: ChatReply["sources"] = []): ChatReply => ({ ...base, text: T.noData[lang], tools, sources, uncertain: true });
  let matched = INTENTS.filter((i) => i.words.test(q) && TOOL_MAP[i.tool]);
  // 주차 요금·할인·수용 대수: 실시간 현황이 아니라 공식 FAQ 로. FAQ 에 없으면 지어내지 않고 '데이터에 없음 + 공식 안내'
  const parkInfo = matched.some((m) => m.tool === "get_parking_status") ? parkingInfoQuery(q) : null;
  if (parkInfo) {
    const faq = await callTool("search_faq", { query: parkInfo, lang });
    if (!(faq.data as { results: unknown[] }).results.length) return noData(["search_faq"], faq.sources);
    return { ...base, text: faq.summary, tools: ["search_faq"], cards: faq.card ? [{ tool: "search_faq", card: faq.card, data: faq.data }] : [], sources: faq.sources, toolSummaries: [faq.summary], actions: replyActions([{ tool: "search_faq", r: faq }]) };
  }
  // 주차장별 빈자리·정확한 수치는 데이터에 없다(세 구역 합계만) — 합계를 그 답처럼 내놓지 않는다
  if (matched.some((m) => m.tool === "get_parking_status") && (PER_LOT.test(q) || EXACT.test(q))) return noData();
  // "주차 혼잡"처럼 주차 질문이면 붐빔 캘린더는 제외, 출차 질문이면 주차 현황 제외
  if (matched.some((m) => m.tool === "get_parking_status")) matched = matched.filter((m) => m.tool !== "get_crowd_calendar");
  if (matched.some((m) => m.tool === "predict_exit_wait" || m.tool === "plan_trip_home")) matched = matched.filter((m) => m.tool !== "get_parking_status" && m.tool !== "get_events");
  if (matched.some((m) => m.tool === "get_local_sports")) matched = matched.filter((m) => m.tool !== "get_events");
  matched = matched.slice(0, 2);
  const results: { tool: string; r: ToolResult }[] = [];
  for (const m of matched) {
    try {
      const date = m.tool === "get_events" ? explicitDate(q) : null;
      const args = date ? { date_from: date, date_to: date, lang } : withContext(m.tool, m.args(q, lang), ctx);
      results.push({ tool: m.tool, r: await callTool(m.tool, args) });
    } catch {
      /* 개별 도구 실패는 무시하고 다음 */
    }
  }
  // 확신 검사: 질문의 이름·날짜·시점이 도구 결과에 없으면 지어내지 않는다
  for (const { tool, r } of results) {
    const blob = JSON.stringify(r.data ?? {}) + r.summary;
    if (tool === "get_events") {
      const ents = namedEntities(q).filter((w) => !blob.toLowerCase().includes(w.toLowerCase()));
      const n = (r.data as { events?: unknown[] } | undefined)?.events?.length ?? 0;
      if (ents.length || (explicitDate(q) && n === 0)) return noData([tool], r.sources);
    }
    if (tool === "search_lost_items") {
      const when = WHEN_WORDS.find(([w]) => w.test(q));
      if (when) {
        const since = addDays(todayKST(), -when[1]);
        const items = ((r.data as { entries?: { date?: string }[] } | undefined)?.entries ?? []).filter((x) => (x.date ?? "") >= since);
        if (!items.length) return noData([tool], r.sources);
      }
    }
  }
  // 의도가 없거나 결과가 비면 FAQ
  if (!results.length) {
    const faq = await callTool("search_faq", { query: q, lang });
    const hit = (faq.data as { results: unknown[] }).results.length > 0;
    if (hit) results.push({ tool: "search_faq", r: faq });
    else if (isClearlyOffTopic(q)) return { ...base, text: T.offTopic[lang] };
    else return { ...base, text: T.noAnswer[lang], sources: faq.sources, tools: ["search_faq"] };
  }
  const text = results
    .map(({ r }) => r.summary) // FAQ 의 '한국어 원문' 표시는 도구 요약문에 들어 있다(F-12)
    .join("\n\n");
  return {
    ...base,
    text,
    tools: results.map((x) => x.tool),
    cards: results.filter(({ r }) => r.card).map(({ tool, r }) => ({ tool, card: r.card, data: r.data })),
    sources: results.flatMap((x) => x.r.sources),
    toolSummaries: results.map((x) => x.r.summary),
    actions: replyActions(results),
  };
}
