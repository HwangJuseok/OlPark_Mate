/**
 * 역·출발점 이름 사전(4개 언어) — 지도 화면과 도구(get_station_access·plan_trip_home) 응답이 같이 쓴다(F-11, D-082).
 * 근거: 서울시 열린데이터광장 '서울교통공사 노선별 지하철역 정보'(SearchSTNBySubwayLineInfo, 2026-12-01 조회)의 역명 다국어 표기.
 *   올림픽공원  Olympic Park    · 奥林匹克公园 · オリンピックゴンウォン      몽촌토성  Mongchontoseong · 梦村土城 · モンチョントソン
 *   한성백제    Hanseong Baekje · 汉城百济     · ハンソンベクチェ            둔촌오륜  Dunchon Oryun   · 遁村五轮 · トゥンチョノリュン      방이  Bangi · 芳荑 · パンイ
 * 영어·중국어는 그 표기 그대로. 일본어 공식 표기는 소리를 옮긴 가타카나라, 뜻이 통하는 한자 이름(オリンピック公園駅)을 쓰고
 * 도구 응답처럼 글로 안내할 때는 역 안내판의 가타카나 표기를 괄호로 덧붙인다(stationNameFull).
 */
import type { Lang } from "@/lib/tools/types";

export const STATION_NAMES: Record<string, Record<Lang, string>> = {
  올림픽공원: { ko: "올림픽공원역", en: "Olympic Park Stn", ja: "オリンピック公園駅", zh: "奥林匹克公园站" },
  몽촌토성: { ko: "몽촌토성역", en: "Mongchontoseong Stn", ja: "夢村土城駅", zh: "梦村土城站" },
  한성백제: { ko: "한성백제역", en: "Hanseong Baekje Stn", ja: "漢城百済駅", zh: "汉城百济站" },
  방이: { ko: "방이역", en: "Bangi Stn", ja: "芳荑駅", zh: "芳荑站" },
  둔촌오륜: { ko: "둔촌오륜역", en: "Dunchon Oryun Stn", ja: "遁村五輪駅", zh: "遁村五轮站" },
};
/** 일본어 공식 표기(역 안내판의 가타카나) */
export const STATION_KANA: Record<string, string> = { 올림픽공원: "オリンピックゴンウォン", 몽촌토성: "モンチョントソン", 한성백제: "ハンソンベクチェ", 둔촌오륜: "トゥンチョノリュン", 방이: "パンイ" };
export const stationName = (st: string, lang: Lang) => STATION_NAMES[st]?.[lang] ?? (lang === "ko" ? `${st}역` : st);
/** 글로 안내할 때의 역 이름: 일본어는 안내판 가타카나 표기를 괄호로 덧붙인다 */
export const stationNameFull = (st: string, lang: Lang) => (lang === "ja" && STATION_KANA[st] ? `${stationName(st, lang)}(${STATION_KANA[st]})` : stationName(st, lang));
/** 호선 표기: "5·9" → 5·9호선 / Line 5·9 / 5·9号線 / 5·9号线 */
export const lineLabel = (lines: string, lang: Lang) => ({ ko: `${lines}호선`, en: `Line ${lines}`, ja: `${lines}号線`, zh: `${lines}号线` })[lang];

export const MAP_WORDS: Record<string, Record<Lang, string>> = {
  exit: { ko: "{n}번 출구", en: "Exit {n}", ja: "{n}番出口", zh: "{n}号出口" },
  elevator: { ko: "엘리베이터", en: "Elevator", ja: "エレベーター", zh: "电梯" },
  lift: { ko: "휠체어 리프트", en: "Wheelchair lift", ja: "車いすリフト", zh: "轮椅升降机" },
  entrance: { ko: "입구", en: "entrance", ja: "入口", zh: "入口" },
  normal: { ko: "일반 길", en: "Regular route", ja: "通常ルート", zh: "普通路线" },
  stepFree: { ko: "계단 없는 길", en: "Step-free route", ja: "段差のないルート", zh: "无台阶路线" },
  stepFreeGuide: { ko: "계단 없는 길로 안내", en: "Step-free directions", ja: "段差のない道で案内", zh: "按无台阶路线引导" },
  lines: { ko: "{l}호선", en: "Line {l}", ja: "{l}号線", zh: "{l}号线" },
  srcTmap: { ko: "경로 © TMAP", en: "Route © TMAP", ja: "経路 © TMAP", zh: "路线 © TMAP" },
  srcOsm: { ko: "OSM 기준 경로", en: "OSM-based route", ja: "OSM基準ルート", zh: "基于OSM的路线" },
  srcSaved: { ko: "거리·시간은 TMAP 저장본 기준", en: "Distance/time from the saved TMAP route", ja: "距離・時間はTMAP保存データ基準", zh: "距离/时间基于TMAP保存数据" },
  savedNote: { ko: "이 역에서 가는 경로 선은 아직 없어요. 역과 공연장 위치만 표시해요.", en: "No route line is available from this station yet; only the station and venue are shown.", ja: "この駅からの経路線はまだありません。駅と会場の位置のみ表示します。", zh: "该站暂无路线线条，仅显示车站与场馆位置。" },
  noRoute: { ko: "이 역의 경로 정보가 없어요.", en: "No route data for this station.", ja: "この駅の経路情報はありません。", zh: "没有该站的路线数据。" },
  osmNote: { ko: "TMAP 실시간 경로를 못 받아 OpenStreetMap 보행로로 계산한 경로예요.", en: "Live TMAP route unavailable; this route was computed from OpenStreetMap footways.", ja: "TMAPのリアルタイム経路を取得できず、OpenStreetMapの歩道で計算した経路です。", zh: "无法获取TMAP实时路线，此路线由OpenStreetMap人行道计算。" },
  loading: { ko: "경로를 불러오는 중이에요…", en: "Loading the route…", ja: "経路を読み込み中…", zh: "正在加载路线…" },
  mapFailed: { ko: "지도를 불러오지 못했어요. 아래 단계 안내를 봐 주세요.", en: "The map could not load. See the step list below.", ja: "地図を読み込めませんでした。下の案内をご覧ください。", zh: "地图加载失败，请查看下方的步骤说明。" },
  stationPick: { ko: "출발 역", en: "Start station", ja: "出発駅", zh: "出发车站" },
  nearest: { ko: "가장 가까움", en: "Nearest", ja: "最寄り", zh: "最近" },
  steps: { ko: "가는 길", en: "Directions", ja: "行き方", zh: "路线说明" },
  legend: { ko: "범례", en: "Legend", ja: "凡例", zh: "图例" },
  osmAttr: { ko: "지도 © OpenStreetMap 기여자", en: "Map © OpenStreetMap contributors", ja: "地図 © OpenStreetMap 貢献者", zh: "地图 © OpenStreetMap 贡献者" },
  from: { ko: "출발", en: "From", ja: "出発", zh: "出发" },
  minutes: { ko: "{n}분", en: "{n} min", ja: "{n}分", zh: "{n}分钟" },
  rememberNote: { ko: "선택은 이 브라우저에 기억돼요.", en: "Your choice is remembered in this browser.", ja: "選択はこのブラウザに保存されます。", zh: "您的选择会保存在此浏览器中。" },
};
export const mw = (k: keyof typeof MAP_WORDS, lang: Lang, vars: Record<string, string | number> = {}) =>
  Object.entries(vars).reduce((s, [a, b]) => s.replaceAll(`{${a}}`, String(b)), MAP_WORDS[k][lang]);
