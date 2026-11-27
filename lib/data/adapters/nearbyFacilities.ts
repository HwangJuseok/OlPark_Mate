import { createAdapter } from "../adapter";
import { ApiError, dataGoKrKey } from "../keys";
import { datasetInfo } from "../registry";
import type { NearbyFacility } from "../types";

/**
 * 공원 근처 체육시설 — 서울올림픽기념국민체육진흥공단 전국체육시설 정보(apis.data.go.kr/B551014/SRVC_API_SFMS_FACI)
 * 실제 호출 확인(2026-11-28, DATA_GO_KR_KEY): 전국 154,741곳. `cpb_nm=송파구` 로 거르면 1,628곳(numOfRows 1000 × 2쪽).
 *   (addr_cpb_nm·ctpv_nm 은 거르는 데 안 먹힘 — 결과가 전국 그대로)
 * 필드: faci_cd, faci_nm, ftype_nm, faci_gb_nm(공공 44·신고 1,582·등록 2), faci_stat_nm(정상운영 1,092·폐업 535),
 *   inout_gbn_nm, faci_lat, faci_lot(좌표 없는 곳 71), faci_road_addr, faci_addr, faci_tel_no, faci_homepage, nation_yn
 * 정규화: 정상운영 + 좌표 있음 + 공원 가운데에서 4km 안, 가까운 순.
 * 원본에 이름이 '테스트'·'시'·'시설명' 인 자리표시 행이 정상운영으로 들어 있어 뺀다(docs/data-feedback.md 에 보고).
 */
const PLACEHOLDER_NAMES = new Set(["테스트", "시", "시설명"]);
export const PARK_CENTER = { lat: 37.51895, lon: 127.12388 }; // 올림픽공원 편의시설 161곳 좌표 평균
const PARK_BOX = {
  lat0: 37.5128,
  lat1: 37.5245,
  lon0: 127.1156,
  lon1: 127.1306,
}; // 같은 161곳의 범위
const MAX_KM = 4;

export function distanceKm(lat: number, lon: number) {
  const R = 6371;
  const dLat = ((lat - PARK_CENTER.lat) * Math.PI) / 180;
  const dLon = ((lon - PARK_CENTER.lon) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((PARK_CENTER.lat * Math.PI) / 180) *
      Math.cos((lat * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

type Row = Record<string, string | number | undefined>;
const str = (v: unknown) =>
  v === undefined || v === null ? undefined : String(v).trim() || undefined;

export const nearbyFacilities = createAdapter<Row[], NearbyFacility>({
  key: "nearbyFacilities",
  ttl: 86400,
  fetchLive: async () => {
    const key = dataGoKrKey();
    if (!key) throw new ApiError("no-key", "키 없음");
    const rows: Row[] = [];
    for (let page = 1; page <= 3; page++) {
      const u = `${datasetInfo("nearbyFacilities").endpoint}?serviceKey=${encodeURIComponent(key)}&pageNo=${page}&numOfRows=1000&resultType=json&cpb_nm=${encodeURIComponent("송파구")}`;
      const r = await fetch(u, {
        signal: AbortSignal.timeout(20000),
        next: { revalidate: 86400 },
      } as RequestInit);
      if (!r.ok) throw new ApiError("no-response", `HTTP ${r.status}`);
      const j = await r.json();
      const body = j?.response?.body;
      if (j?.response?.header?.resultCode !== "00" || !body)
        throw new ApiError(
          "bad-response",
          String(j?.response?.header?.resultMsg ?? "bad response"),
        );
      const items: Row[] = body.items?.item ?? [];
      rows.push(...items);
      if (rows.length >= Number(body.totalCount ?? 0) || items.length === 0)
        break;
    }
    return rows;
  },
  normalize: (rows) =>
    rows
      .map((r): NearbyFacility | null => {
        const lat = Number(r.faci_lat);
        const lon = Number(r.faci_lot);
        if (
          str(r.faci_stat_nm) !== "정상운영" ||
          !Number.isFinite(lat) ||
          !Number.isFinite(lon) ||
          !lat ||
          !lon
        )
          return null;
        const d = distanceKm(lat, lon);
        if (d > MAX_KM) return null;
        const inBox =
          lat >= PARK_BOX.lat0 &&
          lat <= PARK_BOX.lat1 &&
          lon >= PARK_BOX.lon0 &&
          lon <= PARK_BOX.lon1;
        return {
          id: str(r.faci_cd) ?? `${lat},${lon}`,
          name: str(r.faci_nm) ?? "",
          type: str(r.ftype_nm) ?? str(r.fcob_nm) ?? "",
          kind: str(r.faci_gb_nm) ?? "",
          inout: str(r.inout_gbn_nm),
          addr: str(r.faci_road_addr) ?? str(r.faci_addr),
          tel: str(r.faci_tel_no),
          homepage: str(r.faci_homepage),
          lat,
          lon,
          distanceKm: Math.round(d * 100) / 100,
          inPark: inBox || str(r.nation_yn) === "Y",
        };
      })
      .filter(
        (x): x is NearbyFacility =>
          !!x && !!x.name && !PLACEHOLDER_NAMES.has(x.name),
      )
      .sort((a, b) => a.distanceKm - b.distanceKm),
});
