import { readFileSync } from "node:fs";
import path from "node:path";
import { createAdapter } from "../adapter";
import { ApiError, parkingKey } from "../keys";
import type { ParkingLive } from "../types";
import { liveComparable, liveLevel, liveLongTermEst } from "../parkingBaseline";
import { dayType } from "../../time";

/**
 * 실시간 주차현황 — https://www.ksponco.or.kr/online/main/parkingorsApi.do?apiKey={KSPONCO_PARKING_API_KEY}
 * 실제 호출로 확인(2026-11-27):
 *  - 파라미터 이름은 **apiKey** 만 동작 (ApiKey·apikey → 401 {"error":"잘못된 API 키"})
 *  - 정상 응답: HTTP 200, 본문 JSON `[{"parking_sum":1782}]` (Content-Type 은 text/html)
 *  - 문서상 결과코드 0000(정상)/9999(점검중)는 정상 응답 본문에 없음 → 9999·"점검" 문자열이 오면 점검중으로 처리
 *  - 출력은 동2·남2·북2 구역 합계 1개뿐 (주차장별 수치·주차면 수 미제공)
 * 캐시: 60초(D-073 — 실시간 값이라 짧게, 기관 서버 부담은 인스턴스·Next 데이터 캐시 공유로 분당 1회 이내). 실패·점검 시 마지막 정상값 + 상태 표시. 화면의 기준 시각은 observedAt(실제 받은 시각).
 */
const ENDPOINT = "https://www.ksponco.or.kr/online/main/parkingorsApi.do";
const TTL_SEC = 60;

export interface ParkingLiveEx extends ParkingLive {
  observedAt: string;
  state: "ok" | "maintenance" | "stale";
  occupancyPct?: number;
  level?: "smooth" | "busy" | "full";
  /** 판단 보류: 받은 시각(KST)이 실시간 대수를 2025 기록과 견줄 수 없는 시간대라 단계(level)를 내지 않음(D-084). 대수는 그대로 */
  held?: boolean;
  /** 보정(D-085): 견줄 수 있는 시간대면 장기 주차 추정분을 뺀 대수로 occupancyPct·level 을 매긴다. total 은 원시 대수 그대로 */
  correctedTotal?: number;
  longTermEst?: number;
  rawOccupancyPct?: number;
  capacityEst?: number;
  thresholds?: { busyPct: number; fullPct: number };
}

let lastGood: { value: number; at: string } | null = null;

/** 세 구역 추정 수용량과 혼잡·만차 기준(data/processed/parking-calibration.json, 읽기만) */
export function calibration(): { capacityEst: number; thresholds: { busyPct: number; fullPct: number } } | null {
  try {
    return JSON.parse(readFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), "data/processed/parking-calibration.json"), "utf8"));
  } catch {
    return null;
  }
}

/**
 * 실시간 대수 → 점유율·단계(lib/data/parkingBaseline.ts 의 liveLevel 과 같은 함수). 받은 시각(KST)의 요일 유형·시간대가
 * 견줄 수 없는 시간대(liveComparable=false, 평일 21 ~ 8시·주말·공휴일 22 ~ 9시)면 단계를 내지 않고 held 로 표시한다(D-084).
 * 견줄 수 있는 시간대는 장기 주차 추정분을 뺀 보정 대수로 매긴다(D-085)
 */
export function withOccupancy(total: number, observedAt: string, state: ParkingLiveEx["state"]): ParkingLiveEx {
  const cal = calibration();
  const base: ParkingLiveEx = { total, scope: "동2·남2·북2 주차구역", observedAt, state };
  if (!cal) return base;
  const kst = new Date(Date.parse(observedAt) + 9 * 3600_000);
  const comparable = liveComparable(dayType(kst.toISOString().slice(0, 10)), kst.getUTCHours());
  const { occupancyPct, level, correctedTotal, longTermEst, rawOccupancyPct } = liveLevel(total, cal, comparable, liveLongTermEst());
  const corr = correctedTotal !== undefined ? { correctedTotal, longTermEst, rawOccupancyPct } : {};
  return { ...base, occupancyPct, ...(level ? { level } : { held: true }), ...corr, capacityEst: cal.capacityEst, thresholds: cal.thresholds };
}

type Raw = { parking_sum?: number | string; resultCode?: string; error?: string }[] | { resultCode?: string; error?: string };

export const parkingLive = createAdapter<Raw, ParkingLiveEx>({
  key: "parkingLive",
  ttl: TTL_SEC,
  fetchLive: async () => {
    const key = parkingKey();
    if (!key) throw new ApiError("no-key", "키 없음");
    let res: Response;
    try {
      res = await fetch(`${ENDPOINT}?apiKey=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(2500), next: { revalidate: TTL_SEC } } as RequestInit);
    } catch {
      throw new ApiError("no-response", "응답 없음");
    }
    const text = await res.text();
    if (res.status === 401) throw new ApiError("key-error", "키오류(401)");
    if (/9999|점검/.test(text)) throw new ApiError("maintenance", "서비스 점검중(9999)");
    if (!res.ok) throw new ApiError("no-response", `HTTP ${res.status}`);
    return JSON.parse(text) as Raw;
  },
  normalize: (raw) => {
    const arr = Array.isArray(raw) ? raw : [];
    const n = Number(arr[0]?.parking_sum);
    if (!Number.isFinite(n)) return [];
    lastGood = { value: n, at: new Date().toISOString() };
    return [withOccupancy(n, lastGood.at, "ok")];
  },
});

/** 실패·점검 시 마지막 정상값을 돌려준다 (같은 인스턴스 메모리) */
export function lastGoodParking(state: "maintenance" | "stale"): ParkingLiveEx | null {
  return lastGood ? withOccupancy(lastGood.value, lastGood.at, state) : null;
}
