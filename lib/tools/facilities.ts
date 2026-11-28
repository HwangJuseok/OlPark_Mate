import { z } from "zod";
import { adapters } from "@/lib/data";
import type { Facility } from "@/lib/data/types";
import { LangSchema } from "./events";
import { defineTool, L } from "./types";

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
    lang: LangSchema,
  }),
  async run({ type, near, lang }) {
    const ds = await adapters.facilities.load();
    const all = ds.items.filter((f) => f.type === type);
    const key = near?.replace(/\s/g, "").toLowerCase();
    const nearHits = key ? all.filter((f) => `${f.place}${f.detail ?? ""}`.replace(/\s/g, "").toLowerCase().includes(key)) : [];
    const items = (nearHits.length ? nearHits : all).map((f) => ({ ...f, map: mapUrl(f) }));
    // 장소 + 상세 위치(예: 'KSPO DOME 1-3게이트 앞') — 같은 장소의 여러 기록은 상세를 이어 붙인다
    const byPlace = new Map<string, string[]>();
    for (const f of items) (byPlace.get(f.place) ?? byPlace.set(f.place, []).get(f.place)!).push(...(f.detail ? [f.detail] : []));
    const places = [...byPlace.entries()].map(([pl, ds]) => (ds.length ? `${pl} (${[...new Set(ds)].join(", ")})` : pl));
    const summary = L(lang, {
      ko: `${type} ${items.length}곳이 있어요${near && !nearHits.length ? `(‘${near}’ 주변 기록이 없어 전체를 보여 줘요)` : ""}: ${places.slice(0, 8).join(", ")}${places.length > 8 ? " 등" : ""}. 2021년 공단 데이터라 현장과 다를 수 있어요.`,
      en: `${items.length} ${type} location(s)${near && !nearHits.length ? ` (none recorded near '${near}', showing all)` : ""}: ${places.slice(0, 8).join(", ")}. (2021 data; may differ on site)`,
      ja: `${type} ${items.length}か所: ${places.slice(0, 8).join("、")}。(2021年時点のデータ)`,
      zh: `${type} 共 ${items.length} 处: ${places.slice(0, 8).join("，")}。(2021年数据，可能与现场不同)`,
    });
    return { data: { type, near, items }, sources: [ds.source], summary, card: "facilities" };
  },
});
