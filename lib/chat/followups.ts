/**
 * 다음 질문 칩(2026-12-01) — 답에서 부른 첫 도구(의도)에 따라 미리 정한 후속 질문 2개를 보여 준다.
 * LLM 이 즉석에서 지어내지 않는다. 모든 질문은 도구가 실제로 답하는 질문(공연·주차·출차·날씨·유실물·역 접근·시설·FAQ)만 넣었다.
 */
type L4 = { ko: string; en: string; ja: string; zh: string };
type Lang = keyof L4;

const Q = {
  nearestWater: { ko: "가장 가까운 음수대는 어디야?", en: "Where is the nearest drinking fountain?", ja: "一番近い給水機はどこ？", zh: "最近的饮水处在哪里？" },
  stepFreeDome: { ko: "지하철역에서 KSPO DOME까지 계단 없는 길 알려줘", en: "Is there step-free access from the subway to KSPO DOME?", ja: "地下鉄の駅からKSPO DOMEまで段差のない道は？", zh: "从地铁站到KSPO DOME有无障碍路线吗？" },
  parkingNow: { ko: "지금 주차장 붐벼?", en: "Is the parking busy now?", ja: "今、駐車場は混んでいますか？", zh: "现在停车场拥挤吗？" },
  parkingFee: { ko: "주차 요금은 얼마야?", en: "How much is parking at Olympic Park?", ja: "駐車料金はいくらですか？", zh: "停车怎么收费？" },
  exitWait: { ko: "공연 끝나고 차로 나가면 얼마나 기다려?", en: "How long is the wait to drive out after the show?", ja: "公演後、車で出るまでどのくらい待ちますか？", zh: "演出结束后开车离场要等多久？" },
  publicLots: { ko: "근처 공영주차장 알려줘", en: "Are there public parking lots nearby?", ja: "近くの公営駐車場は？", zh: "附近有公营停车场吗？" },
  carVsSubway: { ko: "공연 끝나고 차랑 지하철 중 뭐가 빨라?", en: "After the show, is the car or the subway faster?", ja: "公演後は車と地下鉄どちらが早い？", zh: "演出结束后开车和地铁哪个快？" },
  weatherTomorrow: { ko: "내일 날씨 어때?", en: "What's the weather tomorrow?", ja: "明日の天気は？", zh: "明天天气怎么样？" },
  eventsWeekend: { ko: "이번 주말 공연 뭐 있어?", en: "What shows are on this weekend?", ja: "今週末はどんな公演がありますか？", zh: "这个周末有什么演出？" },
  lostWhere: { ko: "분실물은 어디로 연락해?", en: "Who do I contact about lost items?", ja: "落とし物はどこに連絡すればいい？", zh: "丢了东西该联系哪里？" },
  parkHours: { ko: "공원은 몇 시까지 열어?", en: "What are the park's opening hours?", ja: "公園は何時まで開いていますか？", zh: "公园几点关门？" },
  nearestToilet: { ko: "가장 가까운 화장실은?", en: "Where is the nearest restroom?", ja: "一番近いトイレは？", zh: "最近的厕所在哪？" },
} satisfies Record<string, L4>;

const BY_TOOL: Record<string, (keyof typeof Q)[]> = {
  find_facilities: ["nearestWater", "stepFreeDome"],
  get_parking_status: ["parkingFee", "publicLots"],
  search_faq: ["parkHours", "parkingNow"],
  predict_exit_wait: ["carVsSubway", "parkingNow"],
  plan_trip_home: ["exitWait", "stepFreeDome"],
  get_station_access: ["nearestToilet", "exitWait"],
  get_events: ["exitWait", "weatherTomorrow"],
  get_weather: ["eventsWeekend", "parkingNow"],
  search_lost_items: ["lostWhere", "nearestToilet"],
};
const DEFAULT: (keyof typeof Q)[] = ["eventsWeekend", "parkingNow"];

/** 답에서 부른 도구 목록과 언어 → 후속 질문 2개(방금 물은 질문과 같으면 뺀다) */
export function followUps(tools: string[], lang: Lang, asked = ""): string[] {
  const keys = BY_TOOL[tools.find((t) => BY_TOOL[t]) ?? ""] ?? DEFAULT;
  return keys.map((k) => Q[k][lang]).filter((q) => q.trim() !== asked.trim()).slice(0, 2);
}

export const FOLLOWUP_QUESTIONS = Q;
