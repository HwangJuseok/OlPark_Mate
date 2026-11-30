import { z } from "zod";
import { VENUE_ACCESS_DATE, venueAccess } from "@/lib/data/venueAccess";
import { lineLabel, stationNameFull } from "@/lib/map/stationNames";
import { VENUE_MAP } from "@/lib/data/venues";
import type { SourceMeta } from "@/lib/data/types";
import { LangSchema } from "./events";
import { resolveVenue, venueFallbackNote } from "./exit";
import { defineTool, L } from "./types";

/** 역에서 공연장까지 — 접근성 질문(휠체어·유모차·계단 없는 길)을 이름만 보고 고를 수 있게 따로 둔 도구(D-058). 저장본만 읽는다 */
export const getStationAccess = defineTool({
  name: "get_station_access",
  title: "역에서 공연장까지(계단 없는 길)",
  description:
    "지하철역에서 올림픽공원 공연장까지 걷는 길: 공원 둘레 5개 역(올림픽공원 5·9호선, 한성백제 9호선, 몽촌토성 8호선, 둔촌오륜 9호선, 방이 5호선)의 도보 시간·거리(가까운 순), ♿ 엘리베이터·휠체어 리프트에서 계단 없이 가는 길(휠체어·유모차·교통약자). Step-free / wheelchair-accessible access from the subway to an Olympic Park venue (KSPO DOME, Olympic Hall, Ticketlink Live Arena, Woori Financial Art Hall, 88 Lawn…): walking time and distance from each of the five stations around the park (Olympic Park, Hanseong Baekje, Mongchontoseong, Dunchon Oryun, Bangi), nearest first, and the step-free route from the station elevator or wheelchair lift.",
  input: z.object({
    venue: z
      .string()
      .default("kspodome")
      .describe(
        "kspodome · olympichall · arena · woori · lawn88 · waterstage · muselive, or a venue name",
      ),
    lang: LangSchema,
  }),
  async run({ venue, lang }) {
    const v = resolveVenue(venue);
    const a = venueAccess(v.id);
    const sources: SourceMeta[] = [
      {
        key: "venueAccess",
        dataset:
          "역→공연장 도보 경로(TMAP 보행자)·서울시 지하철역 엘리베이터·출입구 리프트 위치",
        provider: "SK오픈API TMAP · 서울특별시",
        url: "https://data.seoul.go.kr/",
        fetchedAt: VENUE_ACCESS_DATE || "2026-11-29",
        mode: "file",
      },
    ];
    if (!a)
      return {
        data: { venue: v.id },
        sources,
        summary: L(lang, {
          ko: "이 공연장의 경로 정보가 없어요.",
          en: "No route data for this venue.",
          ja: "この会場の経路データはありません。",
          zh: "没有该场馆的路线数据。",
        }),
      };
    // 역·노선 이름은 답 언어 표기로(F-11). 공원 둘레 5개 역을 걷는 시간 순으로 모두 준다(F-14) — 저장본에 없는 역은 나오지 않는다
    const name = (st: string) => stationNameFull(st, lang);
    const vn =
      lang === "ko" ? VENUE_MAP[v.id]?.nameKo : VENUE_MAP[v.id]?.nameEn;
    const lines = a.routes.map((r) =>
      L(lang, {
        ko: `${name(r.station)}(${r.lines}호선) 걸어서 ${r.timeMin}분(${r.distanceM}m)${r.stepFree ? `, 계단 없이 ${r.stepFree.via === "lift" ? "휠체어 리프트" : "엘리베이터"}에서 ${r.stepFree.timeMin}분(${r.stepFree.distanceM}m)` : ""}`,
        en: `${name(r.station)} (Line ${r.lines}): ${r.timeMin} min walk (${r.distanceM} m)${r.stepFree ? `; step-free from the ${r.stepFree.via === "lift" ? "wheelchair lift" : "elevator"}: ${r.stepFree.timeMin} min (${r.stepFree.distanceM} m)` : ""}`,
        ja: `${name(r.station)}(${r.lines}号線) 徒歩${r.timeMin}分(${r.distanceM}m)${r.stepFree ? `、段差なし(${r.stepFree.via === "lift" ? "車いすリフト" : "エレベーター"}から)${r.stepFree.timeMin}分(${r.stepFree.distanceM}m)` : ""}`,
        zh: `${name(r.station)}(${r.lines}号线) 步行${r.timeMin}分钟(${r.distanceM}米)${r.stepFree ? `，无台阶(从${r.stepFree.via === "lift" ? "轮椅升降机" : "电梯"})${r.stepFree.timeMin}分钟(${r.stepFree.distanceM}米)` : ""}`,
      }),
    );
    const summary = L(lang, {
      ko: `${vn}까지(가까운 역부터): ${lines.join(" / ")}. TMAP 보행자 경로(계단 없는 길은 '계단 제외' 옵션) 기준이에요.`,
      en: `To ${vn} (nearest station first): ${lines.join(" / ")}. Based on TMAP pedestrian routing (step-free = 'avoid stairs' option) and Seoul's station elevator/lift locations.`,
      ja: `${vn}まで(近い駅から): ${lines.join(" / ")}。TMAP歩行者経路(段差なし=階段回避)とソウル市の駅エレベーター・リフト位置に基づきます。`,
      zh: `前往${vn}(从最近的车站起): ${lines.join(" / ")}。基于TMAP步行路线(无台阶=避开楼梯)和首尔市地铁站电梯·升降机位置。`,
    });
    // 저장본 필드는 그대로 두고, 답 언어의 역·노선 이름(stationName·lineName)을 덧붙인다
    const routes = a.routes.map((r) => ({ ...r, stationName: name(r.station), lineName: lineLabel(r.lines, lang) }));
    return {
      data: { venue: v.id, poiName: a.poiName, routes },
      sources,
      summary: venueFallbackNote(venue, lang) + summary,
    };
  },
});
