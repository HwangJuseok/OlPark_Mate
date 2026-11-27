import { z } from "zod";
import { adapters } from "@/lib/data";
import type { EventItem, SourceMeta } from "@/lib/data/types";
import { VENUE_MAP } from "@/lib/data/venues";
import { addDays, todayKST } from "@/lib/time";
import { defineTool, L, type Lang } from "./types";

export const LangSchema = z.enum(["ko", "en", "ja", "zh"]).default("ko").describe("응답 언어 / response language");

export type DecoratedEvent = EventItem & { venueName?: string; outdoor?: boolean };

export interface EventsData {
  range: { from: string; to: string };
  events: DecoratedEvent[];
  recent: DecoratedEvent[];
}

/** 공연정보 통합(예정 공연) + 공연정보(국문, 2024-11까지) + 영문 공연정보를 합쳐 기간 내 공연을 반환. 포스터는 영문 공연정보의 공연이미지 사용 */
export async function listEvents(from: string, to: string, lang: Lang): Promise<{ data: EventsData; sources: SourceMeta[] }> {
  const [ko, en, up] = await Promise.all([adapters.events.load(), adapters.eventsEn.load(), adapters.perf.load()]);
  const merged = new Map<string, EventItem>();
  const pref = lang === "ko" ? [...en.items, ...ko.items, ...up.items] : [...ko.items, ...up.items, ...en.items]; // 뒤에 오는 것이 우선
  for (const e of pref) {
    const k = `${e.startDate}|${e.title.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "").slice(0, 24)}`; // 한글 포함(유니코드) — \W 는 한글을 지워 다른 공연이 합쳐졌음
    const prev = merged.get(k);
    merged.set(k, { ...prev, ...e, imageUrl: e.imageUrl ?? prev?.imageUrl, venue: e.venue ?? prev?.venue, url: e.url ?? prev?.url });
  }
  const all = [...merged.values()].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const inRange = all.filter((e) => (e.endDate ?? e.startDate) >= from && e.startDate <= to);
  const recent = all.filter((e) => e.startDate < from).slice(-6).reverse();
  const decorate = (e: EventItem) => {
    const v = e.venue ? VENUE_MAP[e.venue] : undefined;
    return { ...e, venueName: v ? (lang === "ko" ? v.nameKo : v.nameEn) : undefined, outdoor: v?.outdoor };
  };
  return {
    data: { range: { from, to }, events: inRange.map(decorate), recent: recent.map(decorate) },
    sources: [up.source, ko.source, en.source],
  };
}

export const getEvents = defineTool({
  name: "get_events",
  title: "공연·행사 조회",
  description:
    "올림픽공원 공연·행사 일정을 조회합니다 (한국체육산업개발 공연정보 + 영문 공연정보, 포스터 이미지 포함). Returns Olympic Park performances/events between two dates.",
  input: z.object({
    date_from: z.string().optional().describe("YYYY-MM-DD, 기본값 오늘"),
    date_to: z.string().optional().describe("YYYY-MM-DD, 기본값 date_from+30일"),
    lang: LangSchema,
  }),
  async run({ date_from, date_to, lang }) {
    const from = date_from ?? todayKST();
    const to = date_to ?? addDays(from, 30);
    const { data, sources } = await listEvents(from, to, lang);
    const n = data.events.length;
    const first = data.events[0];
    const summary =
      n > 0
        ? L(lang, {
            ko: `${from}~${to}에 공연이 ${n}건 있어요. 가장 가까운 공연은 ${first.startDate} ${first.title}이에요.`,
            en: `${n} events between ${from} and ${to}. Next: ${first.startDate} ${first.title}`,
            ja: `${from}〜${to} の公演 ${n}件。直近: ${first.startDate} ${first.title}`,
            zh: `${from}至${to}共有${n}场演出。最近: ${first.startDate} ${first.title}`,
          })
        : L(lang, {
            ko: `${from}~${to}에는 공연이 없어요.${data.recent.length ? ` 최근 공연은 ${data.recent.map((e) => `${e.startDate} ${e.title}`).slice(0, 3).join(", ")}이었어요.` : ""}`,
            en: `No events listed for ${from}–${to}. Recent: ${data.recent.map((e) => `${e.startDate} ${e.title}`).slice(0, 3).join(", ") || "none"}`,
            ja: `${from}〜${to} の公演情報はありません。最近の公演: ${data.recent.map((e) => `${e.startDate} ${e.title}`).slice(0, 3).join(", ") || "なし"}`,
            zh: `${from}至${to}暂无演出信息。最近演出: ${data.recent.map((e) => `${e.startDate} ${e.title}`).slice(0, 3).join(", ") || "无"}`,
          });
    return { data, sources, summary, card: "events" };
  },
});
