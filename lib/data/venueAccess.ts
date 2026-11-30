/**
 * 역에서 공연장까지(저장본 data/processed/venueAccess.json — scripts/build-venue-access.ts 가 만듦).
 * 실행 중에는 SK(TMAP·지오비전 퍼즐) API 를 부르지 않는다(무료 한도가 작음). 브라우저에서도 쓰므로 서버 전용 모듈을 가져오지 않는다.
 * 저장본은 약관을 고려해 공개 저장소에 없다(D-072): scripts/ensure-venue-access.mjs 가 배포 환경 변수에서 복원하고, 없으면
 * 공개 대체 파일(서울시 역 좌표·엘리베이터·리프트만, stub:true)을 둔다 → venueAccessIsStub 가 true 이면 경로·대중교통·혼잡도는 비어 있다.
 */
import data from "@/data/processed/venueAccess.json";

export interface WalkRoute {
  station: string;
  lines: string;
  distanceM: number;
  timeMin: number;
  /** 가장 가까운 엘리베이터(없으면 출입구 리프트)에서 계단 없이 가는 경로(TMAP searchOption 30) */
  stepFree?: {
    distanceM: number;
    timeMin: number;
    via: "elevator" | "lift";
    from: { lat: number; lon: number };
  };
}
export interface VenueAccess {
  poiName: string;
  lat: number;
  lon: number;
  routes: WalkRoute[];
}
export interface TransitHome {
  minutes: number;
  fare?: number;
  transfers?: number;
  legs: {
    mode: string;
    minutes: number;
    route?: string;
    from?: string;
    to?: string;
  }[];
  fetchedAt: string;
}

const D = data as unknown as {
  generatedAt: string;
  stations: { name: string; lines: string; lat: number; lon: number }[];
  venues: Record<string, VenueAccess>;
  congestion: Record<
    string,
    {
      station: string;
      line: string;
      byDow: Record<string, Record<string, number>>;
    }
  >;
  transit: Record<string, TransitHome>;
};

/** true 면 TMAP·SK 저장본이 없는 공개 대체 파일이다(경로·대중교통·혼잡도 없음). 테스트·골든 비교는 이 값으로 건너뛴다 */
export const venueAccessIsStub = (data as unknown as { stub?: boolean }).stub === true;

/**
 * 저장본이 2026-12-01 판(공연장마다 공원 둘레 5개 역이 모두 있음, F-14)인가.
 * 배포·CI 의 환경 변수(VENUE_ACCESS_B64)가 아직 예전 값이면 공연장마다 3개 역뿐이다 — 그때도 화면·도구는 있는 역만 보여 주며 동작하고(없는 역은 숨김),
 * 새 역 값이 들어간 골든·테스트 비교만 건너뛴다(scripts/tools-golden.ts).
 */
export const venueAccessComplete = !venueAccessIsStub && Object.values(D.venues).length > 0 && Object.values(D.venues).every((v) => v.routes.length >= D.stations.length);
/** 저장본을 마지막으로 만든 날(YYYY-MM-DD, KST) */
export const VENUE_ACCESS_DATE = D.generatedAt ? new Date(Date.parse(D.generatedAt) + 9 * 3600e3).toISOString().slice(0, 10) : "";

export const STATION_EN: Record<string, string> = {
  올림픽공원: "Olympic Park",
  몽촌토성: "Mongchontoseong",
  한성백제: "Hanseong Baekje",
  둔촌오륜: "Dunchon Oryun",
  방이: "Bangi",
};

export function venueAccess(id?: string): VenueAccess | undefined {
  return id ? D.venues[id] : undefined;
}

export function stationPoint(name: string) {
  return D.stations.find((s) => s.name === name);
}

/** 그 역의 엘리베이터·휠체어 리프트 위치(서울시 공개 데이터) — 지도 패널의 출발점·아이콘용 */
export function stationAccess(name: string): { station: string; elevators: { lat: number; lon: number }[]; lifts: { lat: number; lon: number }[] } | undefined {
  const acc = (data as unknown as { access: Record<string, { station: string; elevators: { lat: number; lon: number }[]; lifts: { lat: number; lon: number }[] }> }).access;
  return Object.values(acc).find((a) => a.station === name);
}

/** 그 역·요일·시각의 열차 혼잡도(통계, %). 저장본에 아직 없는 칸이면 빈 배열 */
export function stationCongestion(
  station: string,
  date: string,
  hour: number,
): { line: string; pct: number }[] {
  const dow = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][
    new Date(`${date}T00:00:00Z`).getUTCDay()
  ];
  const hh = String(Math.min(23, Math.max(20, hour))).padStart(2, "0");
  return Object.values(D.congestion)
    .filter((c) => c.station === station && c.byDow[dow]?.[hh] !== undefined)
    .map((c) => ({ line: c.line, pct: c.byDow[dow][hh] }));
}

/** 올림픽공원역에서 주요 목적지까지 대중교통(TMAP, 한 번 계산해 저장) */
export const TRANSIT_HOME = D.transit;

/** 카카오맵 길찾기 링크(출발·도착 좌표 그대로) */
export function kakaoRoute(
  from: { name: string; lat: number; lon: number },
  to: { name: string; lat: number; lon: number },
) {
  const p = (x: { name: string; lat: number; lon: number }) =>
    `${encodeURIComponent(x.name)},${x.lat},${x.lon}`;
  return `https://map.kakao.com/link/from/${p(from)}/to/${p(to)}`;
}
