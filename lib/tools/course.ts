import { z } from "zod";
import { adapters } from "@/lib/data";
import type { LawnArea, NatureItem, SourceMeta } from "@/lib/data/types";
import { season as seasonOf, todayKST } from "@/lib/time";
import { LangSchema } from "./events";
import { defineTool, L, type Lang } from "./types";

/**
 * 산책 코스 — 공원 주요 지점(공개 안내도의 명칭)과 구간 도보시간(대략값, **가정**)으로 구성하고,
 * 각 지점에 수목·장미광장·생태공원 갤러리·잔디시설 데이터를 연결해 계절 하이라이트를 붙인다.
 */
interface Stop {
  id: string;
  ko: string;
  en: string;
  /** 이 지점과 연결할 데이터 키워드 */
  match: string[];
  lawn?: string; // 잔디시설정보의 장소명
}
const STOPS: Record<string, Stop> = {
  peace: { id: "peace", ko: "평화의광장", en: "Peace Plaza", match: ["평화"] },
  lake: { id: "lake", ko: "몽촌호수", en: "Mongchon Lake", match: ["몽촌호", "호수"] },
  soma: { id: "soma", ko: "조각공원·소마미술관", en: "Sculpture Park & SOMA", match: ["조각"], lawn: "전시마당" },
  fortress: { id: "fortress", ko: "몽촌토성 산책로", en: "Mongchontoseong Fortress trail", match: ["몽촌뜰", "토성"] },
  tree: { id: "tree", ko: "나홀로나무", en: "Lone Tree", match: ["나홀로"], lawn: "나홀로나무" },
  flower: { id: "flower", ko: "들꽃마루", en: "Wildflower Hill", match: ["들꽃", "뜰꽃"] },
  rose: { id: "rose", ko: "장미광장", en: "Rose Square", match: ["장미"] },
  lake88: { id: "lake88", ko: "88호수·88잔디마당", en: "88 Lake & 88 Lawn", match: ["88"], lawn: "88마당" },
  birch: { id: "birch", ko: "자작나무 군락지(조각의 숲)", en: "Birch grove", match: ["자작"] },
};

/** 코스 템플릿: [지점, 다음 지점까지 도보(분, 가정)] */
const COURSES: { minutes: number; legs: [string, number][] }[] = [
  { minutes: 30, legs: [["peace", 8], ["lake", 10], ["soma", 12], ["peace", 0]] },
  { minutes: 60, legs: [["peace", 8], ["lake", 12], ["fortress", 10], ["tree", 15], ["birch", 15], ["peace", 0]] },
  { minutes: 90, legs: [["peace", 8], ["lake", 12], ["fortress", 10], ["tree", 15], ["flower", 15], ["rose", 15], ["lake88", 15], ["peace", 0]] },
  { minutes: 120, legs: [["peace", 8], ["lake", 12], ["soma", 15], ["fortress", 10], ["tree", 15], ["flower", 15], ["rose", 15], ["lake88", 15], ["birch", 15], ["peace", 0]] },
];

function inSeason(lawn: LawnArea, mmdd: string) {
  if (!lawn.openFrom || !lawn.openTo) return !lawn.closed;
  return lawn.openFrom <= lawn.openTo ? mmdd >= lawn.openFrom && mmdd <= lawn.openTo : mmdd >= lawn.openFrom || mmdd <= lawn.openTo;
}

export async function buildCourse(minutes: number, seasonIn: string | undefined, lang: Lang) {
  const [rose, eco, trees, lawn] = await Promise.all([adapters.roseSquare.load(), adapters.ecoGallery.load(), adapters.trees.load(), adapters.lawn.load()]);
  const today = todayKST();
  const mmdd = today.slice(5);
  const season = (seasonIn as ReturnType<typeof seasonOf>) || seasonOf(today);
  const tpl = [...COURSES].reverse().find((c) => c.minutes <= Math.max(30, minutes)) ?? COURSES[0];
  const nature: NatureItem[] = [...rose.items, ...eco.items, ...trees.items];
  const roseSeason = season === "spring" || season === "autumn";
  const lawnClosed = lawn.items.find((l) => l.closed);
  const stops = tpl.legs.map(([id, walk], i) => {
    const s = STOPS[id];
    const highlights: string[] = [];
    nature.filter((n) => s.match.some((m) => n.name.includes(m) || (n.place ?? "").includes(m))).slice(0, 2).forEach((n) => highlights.push(n.name));
    if (id === "rose") highlights.push(...rose.items.slice(0, 3).map((r) => r.name), roseSeason ? (lang === "ko" ? "장미 개화기" : "rose season") : lang === "ko" ? "비개화기(5~6·9~10월 개화)" : "off-season (blooms May–Jun, Sep–Oct)");
    let lawnInfo: string | undefined;
    if (s.lawn) {
      const l = lawn.items.find((x) => x.place === s.lawn);
      if (l) lawnInfo = inSeason(l, mmdd) ? (lang === "ko" ? `잔디 개방(${l.openInfo})` : `lawn open (${l.openInfo})`) : lang === "ko" ? `잔디 통제기간(${lawnClosed?.openInfo ?? l.openInfo})` : `lawn closed now (${lawnClosed?.openInfo ?? ""})`;
    }
    return { order: i + 1, id, name: lang === "ko" ? s.ko : s.en, walkToNext: walk, highlights: [...new Set(highlights)], lawn: lawnInfo };
  });
  const total = tpl.legs.reduce((a, [, w]) => a + w, 0);
  const sources: SourceMeta[] = [rose.source, eco.source, trees.source, lawn.source];
  return { minutes: total, requested: minutes, season, stops, sources };
}

export const suggestParkCourse = defineTool({
  name: "suggest_park_course",
  title: "산책 코스 추천",
  description:
    "주어진 시간(분)과 계절에 맞는 올림픽공원 산책 코스를 추천합니다. 수목·장미광장·생태공원 갤러리·잔디시설(개방 기간) 데이터를 지점별로 연결합니다. Suggests a walking course for the given minutes/season.",
  input: z.object({ minutes: z.number().min(10).max(240).default(60), season: z.enum(["spring", "summer", "autumn", "winter"]).optional(), lang: LangSchema }),
  async run({ minutes, season, lang }) {
    const c = await buildCourse(minutes, season, lang);
    const summary = L(lang, {
      ko: `약 ${c.minutes}분 코스: ${c.stops.map((s) => s.name).join(" → ")}. ${c.stops.flatMap((s) => s.lawn ?? []).join(", ")}`,
      en: `About ${c.minutes} min: ${c.stops.map((s) => s.name).join(" → ")}. ${c.stops.flatMap((s) => s.lawn ?? []).join(", ")}`,
      ja: `約${c.minutes}分コース: ${c.stops.map((s) => s.name).join(" → ")}`,
      zh: `约${c.minutes}分钟路线: ${c.stops.map((s) => s.name).join(" → ")}`,
    });
    return { data: c, sources: c.sources, summary, card: "course" };
  },
});
