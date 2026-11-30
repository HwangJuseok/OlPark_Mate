import { z } from "zod";
import { STATION_EN, venueAccess } from "@/lib/data/venueAccess";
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
    "지하철역에서 올림픽공원 공연장까지 걷는 길: 가까운 역별 도보 시간·거리, ♿ 엘리베이터·휠체어 리프트에서 계단 없이 가는 길(휠체어·유모차·교통약자). Step-free / wheelchair-accessible access from the subway to an Olympic Park venue (KSPO DOME, Olympic Hall, Ticketlink Live Arena, Woori Financial Art Hall, 88 Lawn…): walking time and distance from the nearest stations, and the step-free route from the station elevator or wheelchair lift.",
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
        fetchedAt: "2026-11-29",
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
    const name = (s: string) =>
      lang === "ko" ? `${s}역` : `${STATION_EN[s] ?? s} Stn`;
    const vn =
      lang === "ko" ? VENUE_MAP[v.id]?.nameKo : VENUE_MAP[v.id]?.nameEn;
    const lines = a.routes.slice(0, 2).map((r) =>
      L(lang, {
        ko: `${name(r.station)}(${r.lines}호선) 걸어서 ${r.timeMin}분(${r.distanceM}m)${r.stepFree ? `, 계단 없이 ${r.stepFree.via === "lift" ? "휠체어 리프트" : "엘리베이터"}에서 ${r.stepFree.timeMin}분(${r.stepFree.distanceM}m)` : ""}`,
        en: `${name(r.station)} (Line ${r.lines}): ${r.timeMin} min walk (${r.distanceM} m)${r.stepFree ? `; step-free from the ${r.stepFree.via === "lift" ? "wheelchair lift" : "elevator"}: ${r.stepFree.timeMin} min (${r.stepFree.distanceM} m)` : ""}`,
        ja: `${name(r.station)}(${r.lines}号線) 徒歩${r.timeMin}分(${r.distanceM}m)${r.stepFree ? `、段差なし(${r.stepFree.via === "lift" ? "車いすリフト" : "エレベーター"}から)${r.stepFree.timeMin}分` : ""}`,
        zh: `${name(r.station)}(${r.lines}号线) 步行${r.timeMin}分钟(${r.distanceM}米)${r.stepFree ? `，无台阶(从${r.stepFree.via === "lift" ? "轮椅升降机" : "电梯"})${r.stepFree.timeMin}分钟` : ""}`,
      }),
    );
    const summary = L(lang, {
      ko: `${vn}까지: ${lines.join(" / ")}. TMAP 보행자 경로(계단 없는 길은 '계단 제외' 옵션) 기준이에요.`,
      en: `To ${vn}: ${lines.join(" / ")}. Based on TMAP pedestrian routing (step-free = 'avoid stairs' option) and Seoul's station elevator/lift locations.`,
      ja: `${vn}まで: ${lines.join(" / ")}。TMAP歩行者経路(段差なし=階段回避)基準。`,
      zh: `前往${vn}: ${lines.join(" / ")}。基于TMAP步行路线(无台阶=避开楼梯)。`,
    });
    return {
      data: { venue: v.id, poiName: a.poiName, routes: a.routes },
      sources,
      summary: venueFallbackNote(venue, lang) + summary,
    };
  },
});
