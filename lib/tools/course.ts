import { z } from "zod";
import { adapters } from "@/lib/data";
import type {
  EcoPhoto,
  LawnArea,
  NatureItem,
  SourceMeta,
} from "@/lib/data/types";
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
  /** 생태공원 갤러리(비정형데이터) 정규화 명소명 — 사진 연결 */
  spots: string[];
  /** 수목·장미 데이터 키워드 */
  match: string[];
  lawn?: string; // 잔디시설정보의 장소명
}
const STOPS: Record<string, Stop> = {
  peace: {
    id: "peace",
    ko: "평화의광장·세계평화의문",
    en: "Peace Plaza & World Peace Gate",
    spots: ["세계평화의문", "평화의광장"],
    match: ["평화"],
  },
  fountain: {
    id: "fountain",
    ko: "몽촌해자 음악분수",
    en: "Mongchon Moat Music Fountain",
    spots: ["몽촌해자 음악분수", "몽촌해자"],
    match: ["해자"],
  },
  fortress: {
    id: "fortress",
    ko: "몽촌토성 산책로",
    en: "Mongchontoseong Fortress trail",
    spots: ["몽촌토성"],
    match: ["몽촌뜰", "토성"],
  },
  tree: {
    id: "tree",
    ko: "나홀로나무",
    en: "Lone Tree",
    spots: ["나홀로나무"],
    match: ["나홀로"],
    lawn: "나홀로나무",
  },
  farm: {
    id: "farm",
    ko: "내성농장",
    en: "Naeseong Farm",
    spots: ["내성농장"],
    match: ["농장"],
  },
  flower: {
    id: "flower",
    ko: "들꽃마루",
    en: "Wildflower Hill",
    spots: ["들꽃마루", "야생화단지"],
    match: ["들꽃", "뜰꽃"],
  },
  rose: {
    id: "rose",
    ko: "장미광장",
    en: "Rose Square",
    spots: ["장미광장"],
    match: ["장미"],
  },
  lake88: {
    id: "lake88",
    ko: "88호수·88잔디마당",
    en: "88 Lake & 88 Lawn",
    spots: ["88호수", "88잔디마당"],
    match: ["88"],
    lawn: "88마당",
  },
  bridge: {
    id: "bridge",
    ko: "곰말다리",
    en: "Gommal Bridge",
    spots: ["곰말다리", "백호다리"],
    match: ["다리"],
  },
};

/** 코스 템플릿: [지점, 다음 지점까지 도보(분, 가정 — 공원 안내도 기준 대략값)] */
const COURSES: { minutes: number; legs: [string, number][] }[] = [
  {
    minutes: 30,
    legs: [
      ["peace", 8],
      ["fountain", 10],
      ["fortress", 12],
      ["peace", 0],
    ],
  },
  {
    minutes: 60,
    legs: [
      ["peace", 8],
      ["fountain", 10],
      ["fortress", 10],
      ["tree", 7],
      ["farm", 15],
      ["peace", 0],
    ],
  },
  {
    minutes: 90,
    legs: [
      ["peace", 8],
      ["fountain", 10],
      ["fortress", 10],
      ["tree", 7],
      ["farm", 15],
      ["flower", 15],
      ["rose", 10],
      ["lake88", 15],
      ["peace", 0],
    ],
  },
  {
    minutes: 120,
    legs: [
      ["peace", 8],
      ["fountain", 10],
      ["bridge", 10],
      ["fortress", 10],
      ["tree", 7],
      ["farm", 15],
      ["flower", 15],
      ["rose", 10],
      ["lake88", 15],
      ["peace", 20],
    ],
  },
];

function inSeason(lawn: LawnArea, mmdd: string) {
  if (!lawn.openFrom || !lawn.openTo) return !lawn.closed;
  return lawn.openFrom <= lawn.openTo
    ? mmdd >= lawn.openFrom && mmdd <= lawn.openTo
    : mmdd >= lawn.openFrom || mmdd <= lawn.openTo;
}

export async function buildCourse(
  minutes: number,
  seasonIn: string | undefined,
  lang: Lang,
) {
  const [roseAll, eco, trees, lawn, photos] = await Promise.all([
    adapters.roseSquare.load(),
    adapters.ecoGallery.load(),
    adapters.roses.load(),
    adapters.lawn.load(),
    adapters.ecoPhotos.load(),
  ]);
  // 장미광장 키(KCISA_KEY_ROSESQUARE)가 없는 환경에서는 샘플(fixture)이다 → 샘플은 실제 안내에 섞지 않는다
  const rose =
    roseAll.source.mode === "fixture" ? { ...roseAll, items: [] } : roseAll;
  const today = todayKST();
  const mmdd = today.slice(5);
  const season = (seasonIn as ReturnType<typeof seasonOf>) || seasonOf(today);
  const tpl =
    [...COURSES].reverse().find((c) => c.minutes <= Math.max(30, minutes)) ??
    COURSES[0];
  const nature: NatureItem[] = [...rose.items, ...eco.items, ...trees.items];
  const roseSeason = season === "spring" || season === "autumn";
  const lawnClosed = lawn.items.find((l) => l.closed);
  const stops = tpl.legs.map(([id, walk], i) => {
    const s = STOPS[id];
    const highlights: string[] = [];
    nature
      .filter((n) =>
        s.match.some((m) => n.name.includes(m) || (n.place ?? "").includes(m)),
      )
      .slice(0, 2)
      .forEach((n) => highlights.push(n.name));
    if (id === "rose")
      highlights.push(
        ...rose.items.slice(0, 3).map((r) => r.name),
        roseSeason
          ? lang === "ko"
            ? "장미 개화기"
            : "rose season"
          : lang === "ko"
            ? "비개화기(5~6·9~10월 개화)"
            : "off-season (blooms May–Jun, Sep–Oct)",
      );
    let lawnInfo: string | undefined;
    if (s.lawn) {
      const l = lawn.items.find((x) => x.place === s.lawn);
      if (l)
        lawnInfo = inSeason(l, mmdd)
          ? lang === "ko"
            ? `잔디 개방(${l.openInfo})`
            : `lawn open (${l.openInfo})`
          : lang === "ko"
            ? `잔디 통제기간(${lawnClosed?.openInfo ?? l.openInfo})`
            : `lawn closed now (${lawnClosed?.openInfo ?? ""})`;
    }
    // 사진: 현재 계절(키워드 기준) → 같은 계절(월 기준) → 그 외 순
    const rank = (p: EcoPhoto) =>
      p.season === season ? (p.seasonFrom === "keyword" ? 0 : 1) : 2;
    const pics = photos.items
      .filter((p) => s.spots.includes(p.spot))
      .sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id))
      .slice(0, 2)
      .map((p) => ({
        src: p.file,
        title: p.title,
        season: p.season,
        inSeason: p.season === season,
      }));
    return {
      order: i + 1,
      id,
      name: lang === "ko" ? s.ko : s.en,
      walkToNext: walk,
      highlights: [...new Set(highlights)].slice(0, 4),
      lawn: lawnInfo,
      photos: pics,
    };
  });
  const total = tpl.legs.reduce((a, [, w]) => a + w, 0);
  const sources: SourceMeta[] = [
    photos.source,
    trees.source,
    ...(rose.items.length ? [rose.source] : []),
    eco.source,
    lawn.source,
  ].filter((x) => x.mode !== "fixture");
  return { minutes: total, requested: minutes, season, stops, sources };
}

export const suggestParkCourse = defineTool({
  name: "suggest_park_course",
  title: "산책 코스 추천",
  description:
    "주어진 시간(분)과 계절에 맞는 올림픽공원 산책 코스를 추천합니다. 수목·장미광장·생태공원 갤러리·잔디시설(개방 기간) 데이터를 지점별로 연결합니다. Suggests a walking course for the given minutes/season.",
  input: z.object({
    minutes: z.number().min(10).max(240).default(60),
    season: z.enum(["spring", "summer", "autumn", "winter"]).optional(),
    lang: LangSchema,
  }),
  async run({ minutes, season, lang }) {
    const c = await buildCourse(minutes, season, lang);
    const summary = L(lang, {
      ko: `약 ${c.minutes}분 코스를 추천해요: ${c.stops.map((s) => s.name).join(" → ")}.${c.stops.some((s) => s.lawn) ? ` ${c.stops.flatMap((s) => s.lawn ?? []).join(", ")}` : ""}`,
      en: `About ${c.minutes} min: ${c.stops.map((s) => s.name).join(" → ")}. ${c.stops.flatMap((s) => s.lawn ?? []).join(", ")}`,
      ja: `約${c.minutes}分コース: ${c.stops.map((s) => s.name).join(" → ")}`,
      zh: `约${c.minutes}分钟路线: ${c.stops.map((s) => s.name).join(" → ")}`,
    });
    return { data: c, sources: c.sources, summary, card: "course" };
  },
});
