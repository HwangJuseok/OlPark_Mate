/**
 * 지도 화면 전용 역·출발점 이름 사전(4개 언어). 일본어는 현지 안내 표기(オリンピック公園駅)를 쓴다.
 * 도구(get_station_access 등) 응답에는 적용하지 않는다 — holdout-2 측정 시점의 도구 출력을 바꾸지 않기 위해서다.
 */
import type { Lang } from "@/lib/tools/types";

export const STATION_NAMES: Record<string, Record<Lang, string>> = {
  올림픽공원: { ko: "올림픽공원역", en: "Olympic Park Stn", ja: "オリンピック公園駅", zh: "奥林匹克公园站" },
  몽촌토성: { ko: "몽촌토성역", en: "Mongchontoseong Stn", ja: "夢村土城駅", zh: "梦村土城站" },
  한성백제: { ko: "한성백제역", en: "Hanseong Baekje Stn", ja: "漢城百済駅", zh: "汉城百济站" },
  방이: { ko: "방이역", en: "Bangi Stn", ja: "芳荑駅", zh: "芳荑站" },
  둔촌오륜: { ko: "둔촌오륜역", en: "Dunchon-oryun Stn", ja: "遁村五輪駅", zh: "遁村五轮站" },
};
export const stationName = (st: string, lang: Lang) => STATION_NAMES[st]?.[lang] ?? (lang === "ko" ? `${st}역` : st);

export const MAP_WORDS: Record<string, Record<Lang, string>> = {
  exit: { ko: "{n}번 출구", en: "Exit {n}", ja: "{n}番出口", zh: "{n}号出口" },
  elevator: { ko: "엘리베이터", en: "Elevator", ja: "エレベーター", zh: "电梯" },
  lift: { ko: "휠체어 리프트", en: "Wheelchair lift", ja: "車いすリフト", zh: "轮椅升降机" },
  entrance: { ko: "입구", en: "entrance", ja: "入口", zh: "入口" },
  normal: { ko: "일반 길", en: "Regular route", ja: "通常ルート", zh: "普通路线" },
  stepFree: { ko: "♿ 계단 없는 길", en: "♿ Step-free route", ja: "♿ 段差のないルート", zh: "♿ 无台阶路线" },
  lines: { ko: "{l}호선", en: "Line {l}", ja: "{l}号線", zh: "{l}号线" },
  srcTmap: { ko: "경로 © TMAP", en: "Route © TMAP", ja: "経路 © TMAP", zh: "路线 © TMAP" },
  srcOsm: { ko: "OSM 기준 경로", en: "OSM-based route", ja: "OSM基準ルート", zh: "基于OSM的路线" },
  srcSaved: { ko: "거리·시간은 TMAP 저장본(2026-11-29) 기준", en: "Distance/time from the saved TMAP route (2026-11-29)", ja: "距離・時間はTMAP保存データ(2026-11-29)基準", zh: "距离/时间基于TMAP保存数据(2026-11-29)" },
  savedNote: { ko: "이 역에서 가는 경로 선은 아직 없어요. 역과 공연장 위치만 표시해요.", en: "No route line is available from this station yet; only the station and venue are shown.", ja: "この駅からの経路線はまだありません。駅と会場の位置のみ表示します。", zh: "该站暂无路线线条，仅显示车站与场馆位置。" },
  noRoute: { ko: "이 역의 경로 정보가 없어요.", en: "No route data for this station.", ja: "この駅の経路情報はありません。", zh: "没有该站的路线数据。" },
  osmNote: { ko: "TMAP 실시간 경로를 못 받아 OpenStreetMap 보행로로 계산한 경로예요.", en: "Live TMAP route unavailable; this route was computed from OpenStreetMap footways.", ja: "TMAPのリアルタイム経路を取得できず、OpenStreetMapの歩道で計算した経路です。", zh: "无法获取TMAP实时路线，此路线由OpenStreetMap人行道计算。" },
  loading: { ko: "경로를 불러오는 중이에요…", en: "Loading the route…", ja: "経路を読み込み中…", zh: "正在加载路线…" },
  mapFailed: { ko: "지도를 불러오지 못했어요. 아래 단계 안내를 봐 주세요.", en: "The map could not load. See the step list below.", ja: "地図を読み込めませんでした。下の案内をご覧ください。", zh: "地图加载失败，请查看下方的步骤说明。" },
  steps: { ko: "가는 길", en: "Directions", ja: "行き方", zh: "路线说明" },
  legend: { ko: "범례", en: "Legend", ja: "凡例", zh: "图例" },
  osmAttr: { ko: "지도 © OpenStreetMap 기여자", en: "Map © OpenStreetMap contributors", ja: "地図 © OpenStreetMap 貢献者", zh: "地图 © OpenStreetMap 贡献者" },
  from: { ko: "출발", en: "From", ja: "出発", zh: "出发" },
  minutes: { ko: "{n}분", en: "{n} min", ja: "{n}分", zh: "{n}分钟" },
  rememberNote: { ko: "선택은 이 브라우저에 기억돼요.", en: "Your choice is remembered in this browser.", ja: "選択はこのブラウザに保存されます。", zh: "您的选择会保存在此浏览器中。" },
};
export const mw = (k: keyof typeof MAP_WORDS, lang: Lang, vars: Record<string, string | number> = {}) =>
  Object.entries(vars).reduce((s, [a, b]) => s.replaceAll(`{${a}}`, String(b)), MAP_WORDS[k][lang]);
