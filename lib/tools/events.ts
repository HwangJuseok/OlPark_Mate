import { DateArg } from "./args";
import { z } from "zod";
import { adapters } from "@/lib/data";
import type { EventItem, SourceMeta } from "@/lib/data/types";
import { VENUE_MAP } from "@/lib/data/venues";
import { addDays, nowKST, todayKST } from "@/lib/time";
import { defineTool, L, type Lang, koTitle } from "./types";
import {
  performsBetween,
  performsOn,
  startTimesOn,
} from "@/lib/model/kopisSchedule";

export const LangSchema = z
  .enum(["ko", "en", "ja", "zh"])
  .default("ko")
  .describe("응답 언어 / response language");

export type DecoratedEvent = EventItem & {
  venueName?: string;
  outdoor?: boolean;
};

export interface EventsData {
  range: { from: string; to: string };
  events: DecoratedEvent[];
  recent: DecoratedEvent[];
}

/**
 * 공연정보 통합(예정 공연) + 공연정보(국문, 2024-11까지) + 영문 공연정보 + KOPIS 를 합쳐 기간 내 공연을 반환.
 * 같은 공연 판단: ① 시작일+제목(문자·숫자만) ② 공연장+시작일+종료일(제목 표기가 기관마다 달라서). KOPIS 는 포스터·시각·가격·예매처를 보탠다.
 */
export async function listEvents(
  from: string,
  to: string,
  lang: Lang,
): Promise<{ data: EventsData; sources: SourceMeta[] }> {
  const [ko, en, up, kp] = await Promise.all([
    adapters.events.load(),
    adapters.eventsEn.load(),
    adapters.perf.load(),
    adapters.kopis.load(),
  ]);
  const merged = new Map<string, EventItem>();
  const alias = new Map<string, string>(); // 제목 키·공연장 키 → 대표 키
  const pref =
    lang === "ko"
      ? [...kp.items, ...en.items, ...ko.items, ...up.items]
      : [...kp.items, ...ko.items, ...up.items, ...en.items]; // 뒤에 오는 것이 우선(제목·공식 링크)
  for (const e of pref) {
    const byTitle = `${e.startDate}|${e.title
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, "")
      .slice(0, 24)}`; // 한글 포함(유니코드) — \W 는 한글을 지워 다른 공연이 합쳐졌음
    const byVenue = e.venue ? `${e.venue}|${e.startDate}` : null; // 기관마다 종료일 표기가 달라(예: CRUSH 12/26 vs 12/27) 시작일까지만 비교
    const k = (byVenue && alias.get(byVenue)) ?? alias.get(byTitle) ?? byTitle;
    const prev = merged.get(k);
    merged.set(k, {
      ...prev,
      ...e,
      id: prev?.id ?? e.id,
      imageUrl: prev?.imageUrl ?? e.imageUrl,
      venue: e.venue ?? prev?.venue,
      url: e.url ?? prev?.url,
      schedule: prev?.schedule ?? e.schedule,
      price: prev?.price ?? e.price,
      cast: prev?.cast ?? e.cast,
      age: prev?.age ?? e.age,
      genre: prev?.genre ?? e.genre,
      booking: prev?.booking ?? e.booking,
      runtimeMin: e.runtimeMin ?? prev?.runtimeMin,
      endDate: [prev?.endDate, e.endDate].filter(Boolean).sort().at(-1),
    });
    alias.set(byTitle, k);
    if (byVenue) alias.set(byVenue, k);
  }
  const all = [...merged.values()].sort((a, b) =>
    a.startDate.localeCompare(b.startDate),
  );
  // 기간이 겹쳐도 KOPIS 일정상 그 사이에 공연이 없는 날(예: 월요일 휴연)만 걸리면 빼낸다
  const inRange = all.filter(
    (e) =>
      (e.endDate ?? e.startDate) >= from &&
      e.startDate <= to &&
      performsBetween(
        e.schedule,
        e.startDate > from ? e.startDate : from,
        (e.endDate ?? e.startDate) < to ? (e.endDate ?? e.startDate) : to,
      ),
  );
  const recent = all
    .filter((e) => e.startDate < from)
    .slice(-6)
    .reverse();
  const decorate = (e: EventItem) => {
    const v = e.venue ? VENUE_MAP[e.venue] : undefined;
    return {
      ...e,
      venueName: v ? (lang === "ko" ? v.nameKo : v.nameEn) : undefined,
      outdoor: v?.outdoor,
    };
  };
  return {
    data: {
      range: { from, to },
      events: inRange.map(decorate),
      recent: recent.map(decorate),
    },
    sources: [up.source, kp.source, ko.source, en.source],
  };
}

export const getEvents = defineTool({
  name: "get_events",
  title: "공연·행사 조회",
  description:
    "올림픽공원 공연·행사 일정을 조회합니다 (한국체육산업개발 공연정보 + 영문 공연정보, 포스터 이미지 포함). Returns Olympic Park performances/events between two dates.",
  input: z.object({
    date_from: DateArg.optional().describe("YYYY-MM-DD, 기본값 오늘"),
    date_to: DateArg.optional().describe("YYYY-MM-DD, 기본값 date_from+30일"),
    lang: LangSchema,
  }),
  async run({ date_from, date_to, lang }) {
    const from = date_from ?? todayKST();
    const to = date_to ?? addDays(from, 30);
    const { data, sources } = await listEvents(from, to, lang);
    const n = data.events.length;
    // 다음 공연 = 지금 이후 가장 가까운 회차(KOPIS 요일별 시작 시각). 기간 안 첫 공연의 '시작일'이 아니다(장기 공연이 과거 날짜로 나오던 버그)
    const now = nowKST().toISOString();
    const today = now.slice(0, 10);
    const hhmm = now.slice(11, 16);
    const title = (e: (typeof data.events)[number]) => koTitle(e.title, lang);
    const occ = data.events.flatMap((e) => {
      const out: { e: typeof e; date: string; time?: string }[] = [];
      let d = [e.startDate, from, today].sort().at(-1)!;
      const last = [e.endDate ?? e.startDate, to].sort()[0];
      for (
        let i = 0;
        i < 400 && d <= last && out.length < 1;
        i++, d = addDays(d, 1)
      ) {
        if (e.schedule && !performsOn(e.schedule, d)) continue;
        const times = e.schedule ? startTimesOn(e.schedule, d) : [];
        const t = times.find((x) => d > today || x >= hhmm);
        if (times.length && !t) continue;
        out.push({ e, date: d, time: t });
      }
      return out;
    });
    occ.sort((a, b) =>
      `${a.date} ${a.time ?? "99:99"}`.localeCompare(
        `${b.date} ${b.time ?? "99:99"}`,
      ),
    );
    const next = occ[0];
    // 하루만 물었으면 그날, 아니면 기간 안에 오늘이 있으면 오늘의 공연을 모두 나열한다
    const focus = from === to ? from : from <= today && today <= to ? today : null;
    const todays = focus
      ? data.events
          .filter(
            (e) =>
              e.startDate <= focus &&
              (e.endDate ?? e.startDate) >= focus &&
              (!e.schedule || performsOn(e.schedule, focus)),
          )
          .map((e) => ({
            e,
            time: e.schedule ? startTimesOn(e.schedule, focus).join("·") : "",
          }))
          .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"))
      : [];
    const one = (e: (typeof data.events)[number], time?: string) =>
      `${title(e)}${e.venueName ? ` @ ${e.venueName}` : ""}${time ? ` ${time}` : ""}`;
    const isToday = focus === today;
    const todayTxt = todays.length
      ? L(lang, {
          ko: ` ${isToday ? "오늘" : focus}: ${todays.map((x) => one(x.e, x.time)).join(" / ")}.`,
          en: ` ${isToday ? "Today" : `On ${focus}`}: ${todays.map((x) => one(x.e, x.time)).join(" / ")}.`,
          ja: ` ${isToday ? "今日" : focus}: ${todays.map((x) => one(x.e, x.time)).join(" / ")}。`,
          zh: ` ${isToday ? "今天" : focus}: ${todays.map((x) => one(x.e, x.time)).join(" / ")}。`,
        })
      : "";
    const nextTxt = next
      ? // 시작 시각을 모르는 공연(KOPIS 요일별 시각이 없는 것)은 그렇다고 적는다 — 밤늦게 '오늘' 날짜만 보이면 아직 안 한 공연처럼 읽혔다(최종 점검 2-2)
        `${next.date}${next.time ? ` ${next.time}` : ` ${L(lang, { ko: "(시작 시각 정보 없음)", en: "(start time not listed)", ja: "(開始時刻の情報なし)", zh: "(无开始时间信息)" })}`} ${one(next.e)}`
      : "-";
    const summary =
      n > 0
        ? L(lang, {
            ko: `${from}~${to}에 공연이 ${n}건 있어요.${todayTxt} 다음 공연: ${nextTxt}.`,
            en: `${n} events between ${from} and ${to}.${todayTxt} Next: ${nextTxt}.`,
            ja: `${from}〜${to} の公演 ${n}件。${todayTxt} 次の公演: ${nextTxt}。`,
            zh: `${from}至${to}共有${n}场演出。${todayTxt} 下一场: ${nextTxt}。`,
          })
        : L(lang, {
            ko: `${from}~${to}에는 공연이 없어요.${
              data.recent.length
                ? ` 최근 공연은 ${data.recent
                    .map((e) => `${e.startDate} ${e.title}`)
                    .slice(0, 3)
                    .join(", ")}이었어요.`
                : ""
            }`,
            en: `No events listed for ${from}–${to}. Recent: ${
              data.recent
                .map((e) => `${e.startDate} ${e.title}`)
                .slice(0, 3)
                .join(", ") || "none"
            }`,
            ja: `${from}〜${to} の公演情報はありません。最近の公演: ${
              data.recent
                .map((e) => `${e.startDate} ${e.title}`)
                .slice(0, 3)
                .join(", ") || "なし"
            }`,
            zh: `${from}至${to}暂无演出信息。最近演出: ${
              data.recent
                .map((e) => `${e.startDate} ${e.title}`)
                .slice(0, 3)
                .join(", ") || "无"
            }`,
          });
    return { data, sources, summary, card: "events" };
  },
});
