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
}

let memo: { at: number; v: { data: CityCrowd; source: SourceMeta } | null } | null = null;

export async function loadCityCrowd() {
  const key = process.env.SEOUL_OPEN_API_KEY;
  if (!key) return null;
  if (memo && Date.now() - memo.at < 5 * 60e3) return memo.v;
  try {
    const url = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(key)}/json/citydata/1/5/${encodeURIComponent("올림픽공원")}`;
    const j = await (await fetchWithTimeout(url, { revalidate: 300, timeoutMs: 8000 })).json();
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
      forecast: (p.FCST_PPLTN ?? []).map((f: Record<string, string>) => ({ time: f.FCST_TIME, level: f.FCST_CONGEST_LVL, min: Number(f.FCST_PPLTN_MIN), max: Number(f.FCST_PPLTN_MAX) })),
    };
    memo = { at: Date.now(), v: { data, source: { key: info.key, dataset: info.nameKo, provider: info.provider, url: info.url, fetchedAt: new Date().toISOString(), mode: "live" } } };
  } catch {
    memo = { at: Date.now(), v: null };
  }
  return memo.v;
}

/**
 * 서울 지하철 실시간 도착정보 (OA-12764) — 실시간 지하철 전용 인증키 필요 (SEOUL_SUBWAY_API_KEY, 없으면 SEOUL_OPEN_API_KEY 시도)
 * 확인: 상세페이지 안내 — recptnDt(도착정보 생성 시각) 기준 보정 필요. 샘플키로는 응답 확인 불가(ERROR-336).
 * 미확인: 응답 배열·필드명(realtimeArrivalList, trainLineNm, arvlMsg2 로 가정) → 키 입력 후 검증, 실패 시 표시 생략.
 */
registerSubwayProvider(async (station: string) => {
  const key = process.env.SEOUL_SUBWAY_API_KEY || process.env.SEOUL_OPEN_API_KEY;
  if (!key) return null;
  const name = station.replace(/역$/, "");
  const url = `http://swopenapi.seoul.go.kr/api/subway/${encodeURIComponent(key)}/json/realtimeStationArrival/0/8/${encodeURIComponent(name)}`;
  const j = await (await fetchWithTimeout(url, { revalidate: 30, timeoutMs: 5000 })).json();
  const list = (j?.realtimeArrivalList ?? []) as Record<string, string>[];
  return list.slice(0, 6).map((r) => ({ line: r.trainLineNm ?? r.subwayId ?? "", msg: r.arvlMsg2 ?? r.arvlMsg3 ?? "" })).filter((x) => x.msg);
});
