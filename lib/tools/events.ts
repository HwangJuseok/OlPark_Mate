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

/** 제목 낱말(2자 이상, 연도 제외)이 짧은 쪽 기준 60% 이상 겹치면 같은 제목으로 본다 — 기관마다 제목 표기가 다르다(괄호·연도·영문 병기) */
const titleWords = (t: string) => new Set(t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2 && !/^(19|20)\d{2}$/.test(w)));
export function sameTitle(a: string, b: string): boolean {
  const x = titleWords(a), y = titleWords(b);
  if (x.size < 2 || y.size < 2) return false;
  let hit = 0;
  for (const w of x) if (y.has(w)) hit++;
  return hit >= 2 && hit / Math.min(x.size, y.size) >= 0.6;
}

export const LangSchema = z
  .enum(["ko", "en", "ja", "zh"])
  .default("ko")
  .describe("응답 언어 / response language");

export type DecoratedEvent = EventItem & {
  venueName?: string;
  outdoor?: boolean;
  /** 조회 기간 안에서 지금 이후 가장 가까운 회차(get_events 가 채운다). 목록은 이 순서로 정렬된다(F-10) */
  next?: { date: string; time?: string };
};

export interface EventsData {
  range: { from: string; to: string };
  events: DecoratedEvent[];
  recent: DecoratedEvent[];
  /** 이름 검색(query)을 했을 때만: 무엇을 어느 범위에서 찾았고 몇 건이 맞았는지 — "없다"를 확정하는 근거(F-08) */
  search?: {
    query: string;
    terms: string[];
    /** 조회 기간 안에서 맞은 공연 수(= events.length) */
    matched: number;
    /** 조회 기간 안 공연 전체 수 */
    searchedTotal: number;
    range: { from: string; to: string };
    /** 일정 전체(오늘 ~ 등록된 마지막 공연일)와 그 안의 공연 수 */
    schedule: { from: string; to: string; total: number };
    /** 조회 기간 밖(앞으로)의 맞는 공연 */
    elsewhere: { id: string; title: string; venueName?: string; startDate: string; endDate?: string }[];
    /** 지난 공연 기록에서 맞는 것(최근 3건까지) */
    past: { id: string; title: string; startDate: string; endDate?: string }[];
  };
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
  const byStart = new Map<string, string[]>(); // 시작일 → 대표 키들(제목이 거의 같은 공연 찾기용)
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
    // ③ 공연장 정보가 한쪽에 없을 때(KOPIS 상세를 못 받은 새 공연 등): 시작일·종료일이 같고 제목 낱말이 거의 겹치면 같은 공연으로 본다
    //    예: "비 (RAIN) 콘서트: THE SMOKE" = "2026 비 (RAIN) CONCERT [THE SMOKE]". 두 쪽 모두 공연장이 있고 서로 다르면 합치지 않는다
    const similar = () =>
      (byStart.get(e.startDate) ?? []).find((key) => {
        const p = merged.get(key)!;
        if (p.venue && e.venue && p.venue !== e.venue) return false;
        if (p.endDate && e.endDate && p.endDate !== e.endDate) return false;
        return sameTitle(p.title, e.title);
      });
    // ④ 같은 공연장에서 기간이 겹치고 제목 낱말이 거의 같으면 같은 공연이다 — 기관마다 시작일이 하루 다르게 적힌 경우
    //    (예: KOPIS "로이킴 LIVE TOUR, R: O: Y in SEOUL" 11/20~22 = 공연정보 통합 "2026-27 로이킴 LIVE TOUR ［R:O:Y］ in SEOUL" 11/21~22)
    const sameRun = () => {
      if (!e.venue) return undefined;
      const eEnd = e.endDate ?? e.startDate;
      for (const [key, p] of merged) {
        if (p.venue !== e.venue || p.startDate === e.startDate) continue;
        if (p.startDate <= eEnd && (p.endDate ?? p.startDate) >= e.startDate && sameTitle(p.title, e.title)) return key;
      }
      return undefined;
    };
    const k = (byVenue && alias.get(byVenue)) ?? alias.get(byTitle) ?? similar() ?? sameRun() ?? byTitle;
    const prev = merged.get(k);
    if (!prev) (byStart.get(e.startDate) ?? byStart.set(e.startDate, []).get(e.startDate)!).push(k);
    merged.set(k, {
      ...prev,
      ...e,
      id: prev?.id ?? e.id,
      startDate: prev && prev.startDate < e.startDate ? prev.startDate : e.startDate, // 시작일이 다르게 적힌 같은 공연(④)은 이른 쪽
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

const nextDay = (d: string) => addDays(d, 1);

/**
 * LLM 에 넘길 공연 한 건(F-08). 목록이 길수록 항목을 줄여 전체 공연이 한도 안에 들어가게 한다 — 공연을 빼는 대신 항목을 뺀다.
 *  full(8건 이하): 요일별 시작 시각표·러닝타임·가격·출연·관람 연령·장르·예매처 이름 / mid(20건 이하): 시작 시각표·러닝타임 / lite: 제목·공연장·기간·다음 회차
 * 2026-12-01 평가 1차 실행에서 시각표·러닝타임을 빼고 넘겼더니 "끝나는 시각", "날짜별 시작 시각" 질문에 '정보 없음'으로 답했다 → 항목을 되살렸다
 */
function llmEvent(e: DecoratedEvent, level: "full" | "mid" | "lite") {
  const base = { title: e.title, venue: e.venueName, start: e.startDate, end: e.endDate && e.endDate !== e.startDate ? e.endDate : undefined, next: e.next ? `${e.next.date}${e.next.time ? ` ${e.next.time}` : ""}` : undefined, outdoor: e.outdoor || undefined };
  if (level === "lite") return base;
  const mid = { ...base, schedule: e.schedule, runtimeMin: e.runtimeMin, startTime: e.schedule ? undefined : e.startTime };
  if (level === "mid") return mid;
  return { ...mid, price: e.price?.slice(0, 200), cast: e.cast?.slice(0, 140), age: e.age, genre: e.genre, bookingSites: e.booking?.map((b) => b.name) };
}
const llmLevel = (n: number) => (n <= 8 ? "full" : n <= 20 ? "mid" : "lite");

/** 검색어 정리: 쉼표·슬래시·세로선으로 나눈 이름들(한국어·영어 표기를 함께 줄 수 있다) */
export function searchTerms(query: string): string[] {
  return [...new Set(query.split(/[,，、/|]+/).map((t) => t.trim()).filter((t) => t.length >= 2))].slice(0, 6);
}
const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/**
 * 공연이 검색어에 맞는가 — 제목·출연진에서 찾는다.
 * 한글·한자·가나가 든 검색어는 띄어쓰기·기호를 뺀 글자열 포함으로, 라틴 글자뿐인 검색어는 낱말 경계로 찾는다
 * (짧은 영어 이름 "IU" 가 "premium" 같은 낱말 안에서 맞는 일을 막는다).
 */
export function matchesEvent(e: { title: string; cast?: string }, terms: string[]): boolean {
  const raw = `${e.title} ${e.cast ?? ""}`;
  const flat = squash(raw);
  return terms.some((t) => {
    if (/^[\x20-\x7e]+$/.test(t)) {
      const esc = t.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*");
      return new RegExp(`(?<![a-z0-9])${esc}(?![a-z0-9])`, "i").test(raw);
    }
    const k = squash(t);
    return k.length >= 2 && flat.includes(k);
  });
}

export const getEvents = defineTool({
  name: "get_events",
  title: "공연·행사 조회",
  description:
    "올림픽공원 공연·행사 일정을 조회합니다 (한국체육산업개발 공연정보 + 영문 공연정보, 포스터 이미지 포함). 특정 가수·공연이 있는지는 query 로 찾습니다 — 날짜를 주지 않으면 일정 전체(오늘 ~ 등록된 마지막 공연)에서 제목·출연진을 찾고, 맞는 공연이 없으면 '없다'고 확정해 줍니다. Returns Olympic Park performances/events between two dates. To check whether a specific artist or show is scheduled, pass `query` (the name; give Korean and English spellings separated by commas, e.g. '아이유, IU'): without dates it searches the whole listed schedule and states definitively when nothing matches.",
  input: z.object({
    date_from: DateArg.optional().describe("YYYY-MM-DD, 기본값 오늘"),
    date_to: DateArg.optional().describe("YYYY-MM-DD, 기본값 date_from+30일(query 가 있으면 등록된 마지막 공연일까지)"),
    query: z.string().optional().describe("가수·공연 이름으로 찾기(제목·출연진). 한국어·영어 표기를 쉼표로 함께 줄 수 있음, 예: '아이유, IU' / artist or show name; comma-separated alternative spellings"),
    lang: LangSchema,
  }),
  async run({ date_from, date_to, query, lang }) {
    const now = nowKST().toISOString();
    const today = now.slice(0, 10);
    const hhmm = now.slice(11, 16);
    const terms = query ? searchTerms(query) : [];
    const searching = terms.length > 0;
    const from = date_from ?? todayKST();
    // 이름으로 찾을 때 날짜를 주지 않았으면 일정 전체(등록된 마지막 공연일까지)를 본다 — "없다"를 확정하려면 전체를 봐야 한다(F-08)
    let to = date_to ?? addDays(from, 30);
    let horizon: { from: string; to: string; total: number } | undefined;
    let all: Awaited<ReturnType<typeof listEvents>> | undefined;
    if (searching) {
      all = await listEvents(today < from ? today : from, "2099-12-31", lang);
      const last = all.data.events.map((e) => e.endDate ?? e.startDate).sort().at(-1) ?? to;
      horizon = { from: today < from ? today : from, to: last, total: all.data.events.length };
      if (!date_to) to = last > to ? last : to;
    }
    const listed = await listEvents(from, to, lang);
    const sources = listed.sources;
    // 다음 공연 = 지금 이후 가장 가까운 회차(KOPIS 요일별 시작 시각). 기간 안 첫 공연의 '시작일'이 아니다(장기 공연이 과거 날짜로 나오던 버그)
    const title = (e: DecoratedEvent) => koTitle(e.title, lang);
    const nextOf = (e: DecoratedEvent): { date: string; time?: string } | undefined => {
      let d = [e.startDate, from, today].sort().at(-1)!;
      const last = [e.endDate ?? e.startDate, to].sort()[0];
      // 그날 공연이 있고 아직 시작 전인 회차가 있으면 그 회차(시각을 모르는 공연은 날짜만)
      const onDay = (day: string): { date: string; time?: string } | undefined => {
        if (e.schedule && !performsOn(e.schedule, day)) return undefined;
        const times = e.schedule ? startTimesOn(e.schedule, day) : [];
        const t = times.find((x) => day > today || x >= hhmm);
        return times.length && !t ? undefined : { date: day, time: t };
      };
      for (let i = 0; i < 400 && d <= last; i++) {
        const hit = onDay(d);
        if (hit) return hit;
        d = nextDay(d);
      }
      return undefined;
    };
    const key = (x?: { date: string; time?: string }) => (x ? `${x.date} ${x.time ?? "99:99"}` : "9999");
    // 목록 순서 = 기간 안에서 다음 회차가 빠른 순(같으면 시작일 순). 답 본문·카드·MCP 응답이 모두 이 순서를 쓴다(F-10) —
    // 전에는 시작일 순이라 오래 하는 공연이 앞을 차지하고, 카드가 앞 4개만 보여 주말에 시작하는 공연이 빠졌다
    const inRange = listed.data.events.map((e) => ({ ...e, next: nextOf(e) })).sort((a, b) => key(a.next).localeCompare(key(b.next)) || a.startDate.localeCompare(b.startDate));
    const events = searching ? inRange.filter((e) => matchesEvent(e, terms)) : inRange;
    const data: EventsData = { range: { from, to }, events, recent: listed.data.recent };
    const n = events.length;
    const next = events.find((e) => e.next);
    const one = (e: DecoratedEvent, time?: string) => `${title(e)}${e.venueName ? ` @ ${e.venueName}` : ""}${time ? ` ${time}` : ""}`;

    if (searching) {
      // 이름 검색: 요청 기간 안의 결과 + (기간을 좁혀 물었을 때) 기간 밖 앞으로의 공연 + 지난 공연 기록
      const q = query!.length > 60 ? `${query!.slice(0, 60)}…` : query!;
      const upcomingAll = all!.data.events.filter((e) => matchesEvent(e, terms));
      const elsewhere = upcomingAll.filter((e) => !events.some((x) => x.id === e.id));
      const past = all!.data.recent.filter((e) => matchesEvent(e, terms)).slice(0, 3);
      const period = (e: DecoratedEvent) => `${e.startDate}${e.endDate && e.endDate !== e.startDate ? `~${e.endDate}` : ""}`;
      const line = (e: DecoratedEvent) => `${title(e)}${e.venueName ? ` @ ${e.venueName}` : ""} (${period(e)})`;
      data.search = { query: query!, terms, matched: n, searchedTotal: listed.data.events.length, range: { from, to }, schedule: horizon!, elsewhere: elsewhere.map((e) => ({ id: e.id, title: e.title, venueName: e.venueName, startDate: e.startDate, endDate: e.endDate })), past: past.map((e) => ({ id: e.id, title: e.title, startDate: e.startDate, endDate: e.endDate })) };
      data.recent = []; // 이름 검색에서는 관계없는 최근 공연을 덧붙이지 않는다
      const N = listed.data.events.length;
      const official = L(lang, {
        ko: " 새로 잡히는 일정은 공식 예매처나 올림픽공원 누리집에서 확인해 주세요.",
        en: " For newly announced dates, check the official ticketing sites or the Olympic Park website.",
        ja: " 新しく決まる日程は公式チケットサイトまたはオリンピック公園の公式サイトでご確認ください。",
        zh: " 新公布的日程请在官方售票平台或奥林匹克公园官网确认。",
      });
      const elseTxt = elsewhere.length
        ? L(lang, {
            ko: ` 그 기간 밖에는 있어요: ${elsewhere.slice(0, 3).map(line).join(" / ")}.`,
            en: ` Outside that period there is: ${elsewhere.slice(0, 3).map(line).join(" / ")}.`,
            ja: ` その期間外にはあります: ${elsewhere.slice(0, 3).map(line).join(" / ")}。`,
            zh: ` 该期间之外有: ${elsewhere.slice(0, 3).map(line).join(" / ")}。`,
          })
        : "";
      const pastTxt = !n && !elsewhere.length && past.length
        ? L(lang, {
            ko: ` 지난 공연 기록에는 있어요: ${past.map(line).join(" / ")}.`,
            en: ` Past listings include: ${past.map(line).join(" / ")}.`,
            ja: ` 過去の公演記録にはあります: ${past.map(line).join(" / ")}。`,
            zh: ` 过去的演出记录中有: ${past.map(line).join(" / ")}。`,
          })
        : "";
      const summary = n
        ? L(lang, {
            ko: `'${q}' 공연을 ${n}건 찾았어요: ${events.slice(0, 5).map(line).join(" / ")}${n > 5 ? ` 외 ${n - 5}건` : ""}. 다음 회차: ${next?.next ? `${next.next.date}${next.next.time ? ` ${next.next.time}` : ""} ${one(next)}` : "-"}. (올림픽공원 일정 ${from}~${to}, 공연 ${N}건에서 찾음)`,
            en: `Found ${n} show(s) for '${q}': ${events.slice(0, 5).map(line).join(" / ")}${n > 5 ? ` and ${n - 5} more` : ""}. Next performance: ${next?.next ? `${next.next.date}${next.next.time ? ` ${next.next.time}` : ""} ${one(next)}` : "-"}. (Searched the Olympic Park schedule ${from} to ${to}, ${N} shows.)`,
            ja: `'${q}' の公演が${n}件見つかりました: ${events.slice(0, 5).map(line).join(" / ")}${n > 5 ? ` ほか${n - 5}件` : ""}。次の公演: ${next?.next ? `${next.next.date}${next.next.time ? ` ${next.next.time}` : ""} ${one(next)}` : "-"}。(オリンピック公園の日程 ${from}〜${to}、公演${N}件から検索)`,
            zh: `找到${n}场“${q}”的演出: ${events.slice(0, 5).map(line).join(" / ")}${n > 5 ? ` 等另外${n - 5}场` : ""}。下一场: ${next?.next ? `${next.next.date}${next.next.time ? ` ${next.next.time}` : ""} ${one(next)}` : "-"}。(在奥林匹克公园日程 ${from}至${to}的${N}场演出中查找)`,
          })
        : L(lang, {
            ko: `올림픽공원 일정(${from}~${to}, 공연 ${N}건)에는 '${q}' 공연이 없어요.`,
            en: `There is no '${q}' show in the Olympic Park schedule (${from} to ${to}, ${N} shows listed).`,
            ja: `オリンピック公園の日程(${from}〜${to}、公演${N}件)に '${q}' の公演はありません。`,
            zh: `奥林匹克公园的日程(${from}至${to}，共${N}场演出)中没有“${q}”的演出。`,
          }) +
          elseTxt +
          pastTxt +
          official;
      const llm = { search: data.search, events: events.slice(0, 40).map((e) => llmEvent(e, llmLevel(n))), omitted: n > 40 ? n - 40 : undefined };
      // 맞는 공연이 없으면 카드를 붙이지 않는다(관계없는 공연 목록이 '없다'는 답 아래에 뜨지 않게)
      return { data, sources, summary, card: n ? ("events" as const) : undefined, llm };
    }

    // 하루만 물었으면 그날, 아니면 기간 안에 오늘이 있으면 오늘의 공연을 모두 나열한다
    const focus = from === to ? from : from <= today && today <= to ? today : null;
    const todays = focus
      ? events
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
    const isToday = focus === today;
    const todayTxt = todays.length
      ? L(lang, {
          ko: ` ${isToday ? "오늘" : focus}: ${todays.map((x) => one(x.e, x.time)).join(" / ")}.`,
          en: ` ${isToday ? "Today" : `On ${focus}`}: ${todays.map((x) => one(x.e, x.time)).join(" / ")}.`,
          ja: ` ${isToday ? "今日" : focus}: ${todays.map((x) => one(x.e, x.time)).join(" / ")}。`,
          zh: ` ${isToday ? "今天" : focus}: ${todays.map((x) => one(x.e, x.time)).join(" / ")}。`,
        })
      : "";
    const nextTxt = next?.next
      ? // 시작 시각을 모르는 공연(KOPIS 요일별 시각이 없는 것)은 그렇다고 적는다 — 밤늦게 '오늘' 날짜만 보이면 아직 안 한 공연처럼 읽혔다(최종 점검 2-2)
        `${next.next.date}${next.next.time ? ` ${next.next.time}` : ` ${L(lang, { ko: "(시작 시각 정보 없음)", en: "(start time not listed)", ja: "(開始時刻の情報なし)", zh: "(无开始时间信息)" })}`} ${one(next)}`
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
    // LLM 에 넘길 간추린 목록 — 기간 안 공연 전부를 카드와 같은 순서로(공연을 빼지 않고 항목 수준을 낮춘다, llmEvent). 최대 40건, 넘으면 그 사실을 적는다
    const llm = {
      range: data.range,
      total: n,
      order: "next performance within the range, earliest first (same order as the card shown to the user)",
      detail: llmLevel(n) === "full" ? undefined : "fields are reduced because the list is long; for prices, cast or per-day times of one show, call get_events again with query or a narrower date range",
      events: events.slice(0, 40).map((e) => llmEvent(e, llmLevel(n))),
      omitted: n > 40 ? n - 40 : undefined,
      recent: n ? undefined : data.recent.slice(0, 3).map((e) => ({ title: e.title, start: e.startDate })),
    };
    return { data, sources, summary, card: "events" as const, llm };
  },
});
