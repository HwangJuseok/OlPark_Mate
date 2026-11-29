import "server-only";
import { registerSubwayProvider } from "@/lib/tools/exit";
import { fetchWithTimeout } from "./adapter";
import { datasetInfo } from "./registry";
import type { SourceMeta } from "./types";

/**
 * 서울시 실시간 도시데이터 (OA-21285)
 * 확인: '서울시 주요 121장소 목록.xlsx'에 **올림픽공원(POI127, Olympic Park)** 이 있음 → 대체 장소 불필요.
 * 확인(샘플 응답): CITYDATA.LIVE_PPLTN_STTS[].AREA_CONGEST_LVL / AREA_CONGEST_MSG / AREA_PPLTN_MIN·MAX / PPLTN_TIME / FCST_PPLTN[](FCST_TIME, FCST_CONGEST_LVL, FCST_PPLTN_MIN·MAX)
 */
export interface CityCrowd {
  area: string;
  level: string; // 여유 / 보통 / 약간 붐빔 / 붐빔
  message: string;
  min: number;
  max: number;
  time: string;
  forecast: { time: string; level: string; min: number; max: number }[];
  /** 공원 안 전시·행사 (EVENT_STTS: EVENT_NM, EVENT_PERIOD "YYYY-MM-DD~YYYY-MM-DD", EVENT_PLACE, URL, THUMBNAIL) — 2026-11-27 실제 응답 확인 */
  events: {
    name: string;
    from: string;
    to: string;
    place: string;
    url?: string;
    thumb?: string;
  }[];
}

let memo: {
  at: number;
  v: { data: CityCrowd; source: SourceMeta } | null;
} | null = null;

let inflight: ReturnType<typeof loadCityCrowdFresh> | null = null;

export async function loadCityCrowd() {
  const key = process.env.SEOUL_OPEN_API_KEY;
  if (!key || process.env.OLPARK_OFFLINE === "1") return null;
  if (memo && Date.now() - memo.at < 5 * 60e3) return memo.v;
  // 같은 요청 안의 여러 카드가 동시에 불러도 외부 호출은 한 번(D-073)
  if (!inflight) inflight = loadCityCrowdFresh(key).finally(() => (inflight = null));
  return inflight;
}

async function loadCityCrowdFresh(key: string) {
  try {
    const url = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(key)}/json/citydata/1/5/${encodeURIComponent("올림픽공원")}`;
    const j = await (
      await fetchWithTimeout(url, { revalidate: 300, timeoutMs: 2500 })
    ).json();
    const p = j?.CITYDATA?.LIVE_PPLTN_STTS?.[0];
    if (!p) throw new Error(j?.RESULT?.["RESULT.MESSAGE"] ?? "no data");
    const info = datasetInfo("seoulCity");
    const data: CityCrowd = {
      area: p.AREA_NM,
      level: p.AREA_CONGEST_LVL,
      message: p.AREA_CONGEST_MSG,
      min: Number(p.AREA_PPLTN_MIN),
      max: Number(p.AREA_PPLTN_MAX),
      time: p.PPLTN_TIME,
      forecast: (p.FCST_PPLTN ?? []).map((f: Record<string, string>) => ({
        time: f.FCST_TIME,
        level: f.FCST_CONGEST_LVL,
        min: Number(f.FCST_PPLTN_MIN),
        max: Number(f.FCST_PPLTN_MAX),
      })),
      events: ((j.CITYDATA.EVENT_STTS ?? []) as Record<string, string>[])
        .map((e) => {
          const [from, to] = (e.EVENT_PERIOD ?? "")
            .split("~")
            .map((x) => x.trim());
          return {
            name: e.EVENT_NM,
            from,
            to: to || from,
            place: (e.EVENT_PLACE ?? "").trim(),
            url: e.URL || undefined,
            thumb: e.THUMBNAIL || undefined,
          };
        })
        .filter((e) => e.name && e.from),
    };
    memo = {
      at: Date.now(),
      v: {
        data,
        source: {
          key: info.key,
          dataset: info.nameKo,
          provider: info.provider,
          url: info.url,
          fetchedAt: new Date().toISOString(),
          mode: "live",
        },
      },
    };
  } catch {
    memo = { at: Date.now(), v: null };
  }
  return memo.v;
}

/**
 * 서울 지하철 실시간 도착정보 (OA-12764) — 실시간 지하철 전용 인증키 (SEOUL_SUBWAY_API_KEY, 없으면 SEOUL_OPEN_API_KEY 시도)
 * 실제 호출 확인(2026-11-27): realtimeArrivalList[] { subwayId(1005/1008/1009), updnLine(상행·하행), trainLineNm("개화행 - 한성백제방면"),
 *   arvlMsg2("3분 40초 후 (중앙보훈병원)" / "전역 출발" / "OO 진입"), barvlDt(초), recptnDt(생성 시각) }
 *   데이터 없음: { status:500, code:"INFO-200" } (realtimeArrivalList 없음)
 * 역명은 API 표기를 그대로 써야 함: "올림픽공원"=9호선만, 5호선은 "올림픽공원(한국체대)", 8호선은 "몽촌토성(평화의문)" ("몽촌토성"은 INFO-200)
 */
const API_STATIONS: Record<string, string[]> = {
  올림픽공원역: ["올림픽공원(한국체대)", "올림픽공원"],
  몽촌토성역: ["몽촌토성(평화의문)"],
  한성백제역: ["한성백제"],
};
const LINE: Record<string, string> = {
  "1005": "5호선",
  "1008": "8호선",
  "1009": "9호선",
};

registerSubwayProvider(async (station: string) => {
  const key =
    process.env.SEOUL_SUBWAY_API_KEY || process.env.SEOUL_OPEN_API_KEY;
  if (!key || process.env.OLPARK_OFFLINE === "1") return null;
  const names = API_STATIONS[station] ?? [station.replace(/역$/, "")];
  const lists = await Promise.all(
    names.map(async (name) => {
      const url = `http://swopenapi.seoul.go.kr/api/subway/${encodeURIComponent(key)}/json/realtimeStationArrival/0/8/${encodeURIComponent(name)}`;
      const j = await (
        await fetchWithTimeout(url, { revalidate: 30, timeoutMs: 2500 })
      )
        .json()
        .catch(() => null);
      return (j?.realtimeArrivalList ?? []) as Record<string, string>[];
    }),
  );
  // 노선·방향별 가장 빠른 열차 1대씩 (최대 6개)
  const seen = new Set<string>();
  return lists
    .flat()
    .sort((a, b) => Number(a.barvlDt || 9999) - Number(b.barvlDt || 9999))
    .filter((r) => {
      const k = `${r.subwayId}|${r.updnLine}|${(r.trainLineNm ?? "").split(" - ")[1] ?? ""}`;
      if (seen.has(k) || !r.arvlMsg2) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 6)
    .map((r) => ({
      line: `${LINE[r.subwayId] ?? ""} ${r.trainLineNm ?? ""}`.trim(),
      msg: r.arvlMsg2,
    }));
});
