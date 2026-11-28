import { z } from "zod";
import { adapters } from "@/lib/data";
import type {
  BoardPost,
  CenterEvent,
  CourseItem,
  NearbyFacility,
  SourceMeta,
} from "@/lib/data/types";
import { archiveYear, withoutOldPosts } from "@/lib/data/freshness";
import { addDays, todayKST } from "@/lib/time";
import { LangSchema } from "./events";
import { defineTool, L } from "./types";

export const LOCAL_TYPES = [
  "skating",
  "tennis",
  "pool",
  "center",
  "soccer",
  "library",
  "nearby",
] as const;
export type LocalType = (typeof LOCAL_TYPES)[number];

export interface LocalData {
  type: LocalType;
  notices: BoardPost[];
  courses: CourseItem[];
  events: CenterEvent[];
  tennis?: { date: string; court: string; free: number; total: number }[];
  books?: { id: string; title: string; author?: string; url?: string }[];
  winter?: boolean;
  courseSports?: string[];
  /** 스포츠센터 종목정보(운영 중 종목명) */
  sportsItems?: string[];
  /** 공원 근처 체육시설(국민체육진흥공단 전국체육시설, 송파구): 공공 시설 목록 + 민간 시설 종류별 수 */
  nearby?: {
    publicList: NearbyFacility[];
    privateByType: [string, number][];
    privateTotal: number;
  };
  /** 근처 공공 테니스장(테니스장 예약 데이터 키가 없을 때도 실제 위치·연락처를 보여 줌) */
  nearbyTennis?: NearbyFacility[];
  /** 제공 데이터가 지난 자료뿐이라 목록에서 뺀 출처(이름 · 제목에 적힌 가장 최근 연도) */
  archived?: { name: "bundang" | "ilsan"; year: number }[];
}

/** 이벤트: 끝난 지 1년이 넘은 것은 뺀다(스케이트장 이벤트 데이터는 2012~2015년뿐 — 지금 행사처럼 보이면 안 됨) */
const curEvents = (items: CenterEvent[], center?: RegExp) => {
  const cutoff = addDays(todayKST(), -365);
  return items
    .filter((e) => !center || center.test(e.center))
    .filter((e) => (e.end ?? e.start ?? e.date ?? "") >= cutoff)
    .sort((a, b) =>
      (b.start ?? b.date ?? "").localeCompare(a.start ?? a.date ?? ""),
    )
    .slice(0, 6);
};

/** 강좌 검색 — 검색어를 낱말로 나눠(요일·흔한 군말 정리) 종목·이름·요일·시간·대상 어디든 모두 맞는 강좌, 없으면 하나라도 맞는 강좌 */
const DAY_WORDS: [RegExp, string][] = [
  [/^(월요일|월|mon(day)?|月曜日?|周一|星期一)$/i, "월"],
  [/^(화요일|화|tue(sday)?|火曜日?|周二|星期二)$/i, "화"],
  [/^(수요일|수|wed(nesday)?|水曜日?|周三|星期三)$/i, "수"],
  [/^(목요일|목|thu(rsday)?|木曜日?|周四|星期四)$/i, "목"],
  [/^(금요일|금|fri(day)?|金曜日?|周五|星期五)$/i, "금"],
  [/^(토요일|토|sat(urday)?|土曜日?|周六|星期六)$/i, "토"],
  [/^(일요일|sun(day)?|日曜日?|周日|星期日|星期天)$/i, "일"],
];
const COURSE_STOP = /^(반|강좌|수업|클래스|프로그램|class(es)?|course(s)?|lesson(s)?|program(s)?|있어요?|있나요|만|하는|에만|only|the|a|for|講座|クラス|课程|课|班)$/i;
const courseLine = (c: CourseItem, lang: "ko" | "en" | "ja" | "zh") => {
  const fee = c.fee ? `${c.fee.toLocaleString("en-US")}${{ ko: "원", en: " KRW", ja: "ウォン", zh: "韩元" }[lang]}` : "";
  return [c.name, c.days, c.time, fee].filter(Boolean).join(" ");
};
export function searchCourses(c: CourseItem[], q?: string) {
  if (!q?.trim()) return c;
  const toks = q
    .split(/[\s,·/()]+/)
    .map((t) => t.replace(/(에만|에서|에|만|반)$/u, ""))
    .filter((t) => t && !COURSE_STOP.test(t))
    .map((t) => DAY_WORDS.find(([re]) => re.test(t))?.[1] ?? t);
  if (!toks.length) return c;
  const hay = (x: CourseItem) => `${x.sport} ${x.name} ${x.days ?? ""} ${x.time ?? ""} ${x.target ?? ""}`.toLowerCase();
  const all = c.filter((x) => toks.every((t) => hay(x).includes(t.toLowerCase())));
  return all.length ? all : c.filter((x) => toks.some((t) => (t.length > 1 || /^[월화수목금토일]$/.test(t)) && hay(x).includes(t.toLowerCase())));
}

export async function localSports(
  type: LocalType,
  q?: string,
): Promise<{ data: LocalData; sources: SourceMeta[] }> {
  const today = todayKST();
  const m = Number(today.slice(5, 7));
  const base: LocalData = { type, notices: [], courses: [], events: [] };
  const filterQ = (c: CourseItem[]) => searchCourses(c, q);
  switch (type) {
    case "skating": {
      const [n, e] = await Promise.all([
        adapters.skating.load(),
        adapters.skatingEvents.load(),
      ]);
      return {
        data: {
          ...base,
          notices: withoutOldPosts(n.items, today),
          events: curEvents(e.items),
          winter: m === 12 || m <= 2,
        },
        sources: [n.source, e.source],
      };
    }
    case "tennis": {
      const [t, nf] = await Promise.all([
        adapters.tennis.load(),
        adapters.nearbyFacilities.load(),
      ]);
      const end = addDays(today, 14);
      const tennis = t.items
        .filter((d) => d.date >= today && d.date <= end)
        .map((d) => ({
          date: d.date,
          court: d.court,
          free: Math.max(0, d.total - d.reserved),
          total: d.total,
        }));
      const nearbyTennis = nf.items.filter(
        (f) => /테니스/.test(f.type) && f.kind === "공공",
      );
      // 예약현황 키(KSPO_TENNIS_API_KEY)가 없으면 샘플 표는 보여 주지 않는다 — 근처 공공 테니스장 실제 정보만
      const sample = t.source.mode === "fixture";
      return {
        data: { ...base, tennis: sample ? undefined : tennis, nearbyTennis },
        sources: sample ? [nf.source] : [t.source, nf.source],
      };
    }
    case "nearby": {
      const nf = await adapters.nearbyFacilities.load();
      const pub = nf.items.filter((f) => f.kind === "공공");
      const priv = nf.items.filter((f) => f.kind !== "공공");
      const byType = new Map<string, number>();
      for (const f of priv) byType.set(f.type, (byType.get(f.type) ?? 0) + 1);
      const privateByType = [...byType.entries()].sort((a, b) => b[1] - a[1]);
      return {
        data: {
          ...base,
          nearby: { publicList: pub, privateByType, privateTotal: priv.length },
        },
        sources: [nf.source],
      };
    }
    case "pool": {
      const [n, c, e] = await Promise.all([
        adapters.pool.load(),
        adapters.poolCourses.load(),
        adapters.sportsEvents.load(),
      ]);
      return {
        data: {
          ...base,
          notices: withoutOldPosts(n.items, today),
          courses: filterQ(c.items).slice(0, 40),
          events: curEvents(e.items, /수영/),
          courseSports: [...new Set(c.items.map((x) => x.sport))].slice(0, 20),
        },
        sources: [n.source, c.source, e.source],
      };
    }
    case "center": {
      const [n, c, bc, ic, bn, il, e, si] = await Promise.all([
        adapters.sportsCenter.load(),
        adapters.sportsCourses.load(),
        adapters.bundangCourses.load(),
        adapters.ilsanCourses.load(),
        adapters.bundang.load(),
        adapters.ilsan.load(),
        adapters.sportsEvents.load(),
        adapters.sportsItems.load(),
      ]);
      const courses = filterQ([...c.items, ...bc.items, ...ic.items]);
      // 분당 공지 API 는 2014~2021년 글뿐(작성일 없음) → 지금 공지처럼 섞지 않는다. 샘플(fixture)은 판단하지 않는다
      const old = (name: "bundang" | "ilsan", d: typeof bn) => {
        const year =
          d.source.mode === "fixture"
            ? undefined
            : archiveYear(
                d.items.map((p) => p.title),
                today,
              );
        return year === undefined ? undefined : { name, year };
      };
      const archived = [old("bundang", bn), old("ilsan", il)].filter(
        (x) => !!x,
      );
      const skip = new Set(archived.map((a) => a.name));
      return {
        data: {
          ...base,
          notices: [
            ...withoutOldPosts(n.items, today).map((p) => ({
              ...p,
              category: "올림픽",
            })),
            ...(skip.has("bundang")
              ? []
              : withoutOldPosts(bn.items, today).map((p) => ({
                  ...p,
                  category: "분당",
                }))),
            ...(skip.has("ilsan")
              ? []
              : withoutOldPosts(il.items, today).map((p) => ({
                  ...p,
                  category: "일산",
                }))),
          ],
          archived: archived.length ? archived : undefined,
          courses: courses.slice(0, 60),
          events: curEvents(e.items, /스포츠센터/),
          courseSports: [
            ...new Set(
              [...c.items, ...bc.items, ...ic.items].map((x) => x.sport),
            ),
          ].slice(0, 30),
          sportsItems: si.items.filter((x) => x.ongoing).map((x) => x.name),
        },
        sources: [
          n.source,
          c.source,
          bc.source,
          ic.source,
          bn.source,
          il.source,
          e.source,
          si.source,
        ],
      };
    }
    case "soccer": {
      const n = await adapters.soccer.load();
      return {
        data: { ...base, notices: withoutOldPosts(n.items, today) },
        sources: [n.source],
      };
    }
    case "library": {
      const b = await adapters.library.load();
      const books = (
        q
          ? b.items.filter(
              (x) => x.title.includes(q) || (x.author ?? "").includes(q),
            )
          : b.items
      ).slice(0, 30);
      return { data: { ...base, books }, sources: [b.source] };
    }
  }
}

export const getLocalSports = defineTool({
  name: "get_local_sports",
  title: "생활체육 정보",
  description:
    "생활체육: 스케이트장(겨울)·테니스장 빈 코트·올림픽수영장·스포츠센터(올림픽/분당/일산) 강좌·축구장·지샘터 도서·공원 근처 공공 체육시설(nearby, 거리순) 정보를 반환합니다. 수영·아쿠아로빅 강좌는 type=pool(올림픽수영장), 그 밖의 스포츠센터 강좌는 type=center. query 는 한국어 종목명과 요일을 낱말로(예: '아쿠아로빅 토', '수영 성인', '요가'). 강좌마다 요일·시간·월 수강료가 나옵니다. Community sports info for residents, incl. public sports facilities near the park.",
  input: z.object({
    type: z.enum(LOCAL_TYPES).default("center"),
    query: z.string().optional().describe("강좌/도서 검색어"),
    lang: LangSchema,
  }),
  async run({ type, query, lang }) {
    const { data, sources } = await localSports(type, query);
    const nC = data.courses.length;
    const NAMES: Record<LocalType, [string, string, string, string]> = {
      skating: ["스케이트장", "Skating rink", "スケート場", "滑冰场"],
      tennis: ["테니스장", "Tennis", "テニス場", "网球场"],
      pool: [
        "올림픽수영장",
        "Olympic pool",
        "オリンピックプール",
        "奥林匹克游泳馆",
      ],
      center: ["스포츠센터", "Sports centers", "スポーツセンター", "体育中心"],
      soccer: ["올팍축구장", "Football pitch", "サッカー場", "足球场"],
      library: ["지샘터 도서관", "Library", "図書館", "图书馆"],
      nearby: [
        "공원 근처 체육시설",
        "Sports facilities near the park",
        "公園近くの体育施設",
        "公园附近体育设施",
      ],
    };
    const nm = NAMES[type][["ko", "en", "ja", "zh"].indexOf(lang)];
    const freeCourts = data.tennis
      ?.filter((d) => d.date === todayKST())
      .reduce((s, d) => s + d.free, 0);
    const summary = L(lang, {
      ko: data.nearby
        ? `${nm}: 공공 체육시설 ${data.nearby.publicList.length}곳(가까운 순: ${data.nearby.publicList
            .slice(0, 4)
            .map((f) => `${f.name} ${f.distanceKm}km`)
            .join(", ")}), 민간 체육시설 ${data.nearby.privateTotal}곳.`
        : `${nm}: 공지 ${data.notices.length}건, 강좌 ${nC}건${data.tennis ? `, 오늘 빈 코트 ${freeCourts ?? 0}면` : ""}${data.books ? `, 도서 ${data.books.length}권` : ""}${data.winter ? " (겨울 시즌)" : ""}. ${data.courses
            .slice(0, 5)
            .map((c) => courseLine(c, "ko"))
            .join(" / ")}`,
      en: data.nearby
        ? `${nm}: ${data.nearby.publicList.length} public facilities (nearest: ${data.nearby.publicList
            .slice(0, 4)
            .map((f) => `${f.name} ${f.distanceKm} km`)
            .join(", ")}), ${data.nearby.privateTotal} private. (Korean source)`
        : `${nm}: ${data.notices.length} notices, ${nC} classes${data.tennis ? `, ${freeCourts ?? 0} free courts today` : ""}${data.books ? `, ${data.books.length} books` : ""}.${nC ? ` ${data.courses.slice(0, 5).map((c) => courseLine(c, "en")).join(" / ")}` : ""} (Korean source)`,
      ja: `${nm}: お知らせ${data.notices.length}件、講座${nC}件${data.tennis ? `、本日の空きコート${freeCourts ?? 0}面` : ""}。${nC ? ` ${data.courses.slice(0, 5).map((c) => courseLine(c, "ja")).join(" / ")}` : ""}`,
      zh: `${nm}: 公告${data.notices.length}条，课程${nC}个${data.tennis ? `，今日空闲场地${freeCourts ?? 0}块` : ""}。${nC ? ` ${data.courses.slice(0, 5).map((c) => courseLine(c, "zh")).join(" / ")}` : ""}`,
    });
    return { data, sources, summary, card: "local" };
  },
});
