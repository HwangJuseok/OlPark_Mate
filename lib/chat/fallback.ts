import "server-only";
import { callTool, TOOL_MAP } from "@/lib/tools";
import type { Lang, ToolResult } from "@/lib/tools/types";
import { addDays, todayKST } from "@/lib/time";
import { isOnTopic, looksLikeInjection } from "./guard";
import { facilityTypeFromText } from "@/lib/tools/facilities";
import type { ChatReply } from "./types";

/**
 * ANTHROPIC_API_KEY 가 없을 때의 규칙 기반 컨시어지.
 * 의도 분류(다국어 키워드) → 같은 도구 레이어 호출 → 도구 요약문으로 답변 + 카드.
 * 의도가 없으면 FAQ 검색, 그래도 없고 공원과 무관하면 정중히 거절.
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
  { tool: "predict_exit_wait", words: /출차|빠져나|기다려|대기|나가는|exit|leave|wait|出庫|待ち|离场|出场|等多久/i, args: (_q, lang) => ({ venue: "kspodome", lang }) },
  { tool: "plan_trip_home", words: /귀가|집에|돌아가|go home|way home|帰り|帰宅|回家/i, args: (_q, lang) => ({ venue: "kspodome", mode: "car", lang }) },
  { tool: "get_parking_status", words: /주차|parking|car park|駐車|停车/i, args: (_q, lang) => ({ lang }) },
  { tool: "get_weather", words: /날씨|비 와|비와|우산|기온|weather|rain|umbrella|天気|雨|天气|下雨/i, args: (q, lang) => ({ date: /내일|tomorrow|明日|明天/i.test(q) ? addDays(todayKST(), 1) : todayKST(), lang }) },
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
  faqKo: { ko: "", en: "(Answer from the official Korean FAQ)", ja: "(公式FAQ・韓国語原文)", zh: "(官方常见问题·韩语原文)" },
} as const;

/**
 * 규칙으로 충분한 '단순 질문'인지 (D-019 비용 절약: LLM 호출 생략)
 * 의도 하나에만 걸리고, 짧고(40자 이하), 비교·추천·이유·조건 같은 복합 표현이 없을 때만 true.
 * 예: "주차 몇 대 남았어?", "오늘 날씨", "화장실 어디" → 규칙 / "공연 끝나고 차랑 지하철 중 뭐가 빨라?" → LLM
 */
const COMPLEX = /그리고|하고 |랑|이랑|아니면|중에|비교|어떻게|어떡|왜|추천|괜찮|좋을까|할까|해야|끝나고|다음|vs|\band\b|\bor\b|how|why|recommend|compare|should|better|after|おすすめ|比較|どう|なぜ|後|推荐|比较|怎么|为什么|之后/i;
export function isSimpleQuestion(q: string) {
  const s = q.trim();
  if (s.length > 40 || COMPLEX.test(s)) return false;
  return INTENTS.filter((i) => i.words.test(s) && TOOL_MAP[i.tool]).length === 1;
}

export async function ruleBasedReply(q: string, lang: Lang): Promise<ChatReply> {
  const base: Omit<ChatReply, "text"> = { cards: [], sources: [], mode: "rules", tools: [], lang };
  if (looksLikeInjection(q)) return { ...base, text: T.injection[lang] };

  let matched = INTENTS.filter((i) => i.words.test(q) && TOOL_MAP[i.tool]);
  // "주차 혼잡"처럼 주차 질문이면 붐빔 캘린더는 제외, 출차 질문이면 주차 현황 제외
  if (matched.some((m) => m.tool === "get_parking_status")) matched = matched.filter((m) => m.tool !== "get_crowd_calendar");
  if (matched.some((m) => m.tool === "predict_exit_wait" || m.tool === "plan_trip_home")) matched = matched.filter((m) => m.tool !== "get_parking_status" && m.tool !== "get_events");
  if (matched.some((m) => m.tool === "get_local_sports")) matched = matched.filter((m) => m.tool !== "get_events");
  matched = matched.slice(0, 2);
  const results: { tool: string; r: ToolResult }[] = [];
  for (const m of matched) {
    try {
      results.push({ tool: m.tool, r: await callTool(m.tool, m.args(q, lang)) });
    } catch {
      /* 개별 도구 실패는 무시하고 다음 */
    }
  }
  // 의도가 없거나 결과가 비면 FAQ
  if (!results.length) {
    const faq = await callTool("search_faq", { query: q, lang });
    const hit = (faq.data as { results: unknown[] }).results.length > 0;
    if (hit) results.push({ tool: "search_faq", r: faq });
    else if (!isOnTopic(q)) return { ...base, text: T.offTopic[lang] };
    else return { ...base, text: T.noAnswer[lang], sources: faq.sources, tools: ["search_faq"] };
  }
  const text = results
    .map(({ tool, r }) => (tool === "search_faq" && lang !== "ko" ? `${r.summary}\n${T.faqKo[lang]}` : r.summary))
    .join("\n\n");
  return {
    ...base,
    text,
    tools: results.map((x) => x.tool),
    cards: results.map(({ tool, r }) => ({ tool, card: r.card, data: r.data })),
    sources: results.flatMap((x) => x.r.sources),
    toolSummaries: results.map((x) => x.r.summary),
  };
}
