import { z } from "zod";
import { adapters } from "@/lib/data";
import type { Facility } from "@/lib/data/types";
import { LangSchema } from "./events";
import { defineTool, L } from "./types";
import { straightM, walkFrom, WALK_M_PER_MIN, type Pt } from "@/lib/map/walkGraph";
import { venueAccess } from "@/lib/data/venueAccess";
import { venueName } from "@/lib/data/venues";

/** 기준점이 공원 편의시설 어디에서든 이만큼(직선) 넘게 떨어져 있으면 '공원 밖'으로 보고 위치 기준으로 찾지 않는다 */
export const OUTSIDE_PARK_M = 1000;
/** 가까운 순 문장에 쓰는 시설 종류 이름(4개 언어) */
const TYPE_LABEL: Record<(typeof FACILITY_TYPES)[number], { en: string; ja: string; zh: string }> = {
  화장실: { en: "restroom", ja: "トイレ", zh: "厕所" },
  음수대: { en: "drinking fountain", ja: "給水機", zh: "饮水处" },
  쓰레기통: { en: "trash bin", ja: "ゴミ箱", zh: "垃圾桶" },
  자판기: { en: "vending machine", ja: "自販機", zh: "自动售货机" },
  간이편의점: { en: "convenience kiosk", ja: "売店", zh: "便利店" },
  식음료판매점: { en: "food and drink stand", ja: "飲食売店", zh: "餐饮店" },
  흡연구역: { en: "smoking area", ja: "喫煙所", zh: "吸烟区" },
};

/** 편의시설 구분 (data.go.kr 15089799 실제 응답의 '구분' 값) */
export const FACILITY_TYPES = ["화장실", "음수대", "쓰레기통", "자판기", "간이편의점", "식음료판매점", "흡연구역"] as const;

const TYPE_WORDS: [RegExp, (typeof FACILITY_TYPES)[number]][] = [
  [/화장실|toilet|restroom|bathroom|washroom|トイレ|お手洗い|厕所|洗手间|卫生间/i, "화장실"],
  [/음수대|물 마실|식수|drinking|water fountain|給水|饮水/i, "음수대"],
  [/쓰레기|trash|bin|garbage|ゴミ|垃圾/i, "쓰레기통"],
  [/자판기|vending|自販機|自动售货/i, "자판기"],
  [/편의점|매점|convenience|store|売店|コンビニ|便利店|小卖部/i, "간이편의점"],
  [/식음료|카페|먹을|food|snack|cafe|食べ|吃/i, "식음료판매점"],
  [/흡연|담배|smok|cigarette|喫煙|タバコ|吸烟/i, "흡연구역"],
];
export function facilityTypeFromText(q: string) {
  return TYPE_WORDS.find(([re]) => re.test(q))?.[1];
}

const mapUrl = (f: Facility) => (f.lat && f.lon ? `https://www.openstreetmap.org/?mlat=${f.lat}&mlon=${f.lon}#map=18/${f.lat}/${f.lon}` : undefined);

export const findFacilities = defineTool({
  name: "find_facilities",
  title: "편의시설 찾기",
  description:
    "올림픽공원 편의시설(화장실·음수대·쓰레기통·자판기·간이편의점·식음료판매점·흡연구역) 위치를 좌표·지도 링크와 함께 찾습니다. near 에 장소명(예: KSPO DOME, 88마당, 평화의 광장)을 주면 그 주변만. Find amenities with coordinates.",
  input: z.object({
    type: z.enum(FACILITY_TYPES).default("화장실"),
    near: z.string().optional().describe("장소 키워드 (예: 평화의 광장, 88마당, 올림픽홀, KSPO DOME)"),
    from_lat: z.number().min(33).max(39).optional().describe("기준점 위도(사용자가 허락한 현재 위치). 주면 가까운 순으로 도보 거리와 함께"),
    from_lon: z.number().min(124).max(132).optional().describe("기준점 경도"),
    venue: z.string().optional().describe("기준 공연장 id(위치가 없거나 공원 밖일 때, 예: kspodome)"),
    step_free: z.boolean().optional().describe("계단 없는 길(보행망에서 계단 제외) 기준 거리"),
    lang: LangSchema,
  }),
  async run({ type, near, from_lat, from_lon, venue, step_free, lang }) {
    const ds = await adapters.facilities.load();
    const all = ds.items.filter((f) => f.type === type);
    const key = near?.replace(/\s/g, "").toLowerCase();
    const nearHits = key ? all.filter((f) => `${f.place}${f.detail ?? ""}`.replace(/\s/g, "").toLowerCase().includes(key)) : [];
    const items = (nearHits.length ? nearHits : all).map((f) => ({ ...f, map: mapUrl(f) }));
    // 기준점(2026-12-01): ① 사용자가 허락한 현재 위치(공원 안일 때만) ② 내 공연장 — 가까운 순 상위 3곳을 OSM 보행로 거리·도보 시간과 함께
    let origin: Pt | null = null;
    let basis: "location" | "venue" | null = null;
    let outside = false;
    if (from_lat !== undefined && from_lon !== undefined) {
      const p = { lat: from_lat, lon: from_lon };
      const nearestM = Math.min(...ds.items.filter((f) => f.lat && f.lon).map((f) => straightM(p, { lat: f.lat!, lon: f.lon! })));
      if (nearestM <= OUTSIDE_PARK_M) [origin, basis] = [p, "location"];
      else outside = true;
    }
    const v = venue ? venueAccess(venue) : undefined;
    if (!origin && v) [origin, basis] = [{ lat: v.lat, lon: v.lon }, "venue"];
    const sf = !!step_free;
    const walks = origin ? walkFrom(origin, items.map((f) => ({ lat: f.lat ?? 0, lon: f.lon ?? 0 })), sf) : [];
    const nearest = origin
      ? items
          .map((f, i) => ({ ...f, walk: f.lat && f.lon ? walks[i] : null }))
          .filter((f): f is typeof f & { walk: { meters: number; minutes: number } } => !!f.walk)
          .sort((a, b) => a.walk.meters - b.walk.meters)
          .slice(0, 3)
      : [];
    const vn = (l: string) => venueName(venue, l);
    const outsideNote = outside
      ? L(lang, {
          ko: ` 지금 위치가 공원에서 1 km 넘게 떨어져 있어 위치 기준으로 찾지 않았어요${basis === "venue" ? `(대신 ${vn("ko")} 기준)` : ""}.`,
          en: ` Your location is more than 1 km from the park, so it was not used${basis === "venue" ? ` (showing distances from ${vn("en")} instead)` : ""}.`,
          ja: ` 現在地が公園から1 km以上離れているため、位置情報は使いませんでした${basis === "venue" ? `(代わりに${vn("ja")}を基準)` : ""}。`,
          zh: ` 当前位置距离公园超过1公里，未按位置查找${basis === "venue" ? `(改为以${vn("zh")}为基准)` : ""}。`,
        })
      : "";
    if (nearest.length) {
      const row = (f: (typeof nearest)[number], i: number) => `${"①②③"[i]} ${f.place}${f.detail ? ` ${f.detail}` : ""} — ${f.walk.meters.toLocaleString("en-US")} m · ${f.walk.minutes}`;
      const sfTxt = { ko: sf ? "(계단 없는 길 기준)" : "", en: sf ? " (step-free paths)" : "", ja: sf ? "(段差のない道で)" : "", zh: sf ? "(无台阶路线)" : "" };
      const summary = L(lang, {
        ko: `${basis === "location" ? "지금 위치에서" : `${vn("ko")} 기준`} 가까운 ${type}${sfTxt.ko}: ${nearest.map((f, i) => `${row(f, i)}분`).join(", ")}. 거리는 OSM 보행로 기준, 도보 시간은 분속 ${WALK_M_PER_MIN} m로 계산했어요. 2021년 공단 데이터라 현장과 다를 수 있어요.${outsideNote}`,
        en: `Nearest ${TYPE_LABEL[type].en} ${basis === "location" ? "from your location" : `from ${vn("en")}`}${sfTxt.en}: ${nearest.map((f, i) => `${row(f, i)} min walk`).join(", ")}. Distances follow OSM footpaths; walking time at ${WALK_M_PER_MIN} m/min. (2021 data; may differ on site)${outsideNote}`,
        ja: `${basis === "location" ? "現在地から" : `${vn("ja")}から`}近い${TYPE_LABEL[type].ja}${sfTxt.ja}: ${nearest.map((f, i) => `${row(f, i)}分`).join("、")}。距離はOSMの歩行路、徒歩時間は分速${WALK_M_PER_MIN} mで計算。(2021年時点のデータ)${outsideNote}`,
        zh: `${basis === "location" ? "离你当前位置" : `离${vn("zh")}`}最近的${TYPE_LABEL[type].zh}${sfTxt.zh}: ${nearest.map((f, i) => `${row(f, i)}分钟`).join("，")}。距离按OSM步行道计算，步行时间按每分钟${WALK_M_PER_MIN}米。(2021年数据，可能与现场不同)${outsideNote}`,
      });
      return { data: { type, near, basis, stepFree: sf, outside, nearest, items }, sources: [ds.source], summary, card: "facilities" };
    }
    // 장소 + 상세 위치(예: 'KSPO DOME 1-3게이트 앞') — 같은 장소의 여러 기록은 상세를 이어 붙인다
    const byPlace = new Map<string, string[]>();
    for (const f of items) (byPlace.get(f.place) ?? byPlace.set(f.place, []).get(f.place)!).push(...(f.detail ? [f.detail] : []));
    const places = [...byPlace.entries()].map(([pl, ds]) => (ds.length ? `${pl} (${[...new Set(ds)].join(", ")})` : pl));
    const summary = L(lang, {
      ko: `${type} ${items.length}곳이 있어요${near && !nearHits.length ? `(‘${near}’ 주변 기록이 없어 전체를 보여 줘요)` : ""}: ${places.slice(0, 8).join(", ")}${places.length > 8 ? " 등" : ""}. 2021년 공단 데이터라 현장과 다를 수 있어요.${outsideNote}`,
      en: `${items.length} ${type} location(s)${near && !nearHits.length ? ` (none recorded near '${near}', showing all)` : ""}: ${places.slice(0, 8).join(", ")}. (2021 data; may differ on site)${outsideNote}`,
      ja: `${type} ${items.length}か所: ${places.slice(0, 8).join("、")}。(2021年時点のデータ)${outsideNote}`,
      zh: `${type} 共 ${items.length} 处: ${places.slice(0, 8).join("，")}。(2021年数据，可能与现场不同)${outsideNote}`,
    });
    return { data: { type, near, ...(outside ? { outside } : {}), items }, sources: [ds.source], summary, card: "facilities" };
  },
});
