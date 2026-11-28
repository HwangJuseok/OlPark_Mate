import { createAdapter } from "../adapter";
import { ApiError } from "../keys";
import type { PublicParkingLot } from "../types";
import { distanceKm } from "./nearbyFacilities";

/**
 * 공원 근처 공영주차장 — 서울 열린데이터광장(SEOUL_OPEN_API_KEY)
 *  - GetParkInfo: 서울 공영주차장 안내 2,244행(주차장 888곳, 같은 주차장이 여러 행). 2026-11-28 실제 호출로 확인한 필드:
 *    PKLT_CD, PKLT_NM, ADDR, PKLT_KND_NM(노외/노상), OPER_SE_NM, TELNO, TPKCT(총 면수), CHGD_FREE_NM(유료/무료),
 *    WD_OPER_BGNG_TM·WD_OPER_END_TM·WE_OPER_BGNG_TM·WE_OPER_END_TM(HHMM), PRK_CRG·PRK_HM(기본 요금·분), ADD_CRG·ADD_UNIT_TM_MNT,
 *    DLY_MAX_CRG, LAT·LOT(좌표 — 888곳 중 766곳이 0)
 *  - GetParkingInfo: 실시간 주차 대수 122곳. PKLT_CD, TPKCT, NOW_PRK_VHCL_CNT, NOW_PRK_VHCL_UPDT_TM
 * 고르는 법:
 *  1) 좌표가 있으면 공원 가운데에서 3km 안(현재 잠실역·신천유수지·천호역 등, 모두 실시간 대수 있음)
 *  2) 좌표가 없으면 공원과 맞닿은 동(방이·오륜·둔촌·성내동)의 노외 주차장만 — 거리를 지어내지 않고 주소만 보여 준다
 *  공통: 노상 주차장·20면 미만(거주자 우선 1면 등)은 뺀다.
 */
const BASE = "http://openapi.seoul.go.kr:8088";
const MAX_KM = 3;
const NEXT_DONGS = /(송파구 (방이동|오륜동))|(강동구 (둔촌동|성내동))/;
const MIN_SPACES = 20;

type Row = Record<string, string | number | undefined>;
const str = (v: unknown) =>
  v === undefined || v === null ? undefined : String(v).trim() || undefined;
const hhmm = (v: unknown) => {
  const s = str(v);
  return s && /^\d{4}$/.test(s) ? `${s.slice(0, 2)}:${s.slice(2)}` : undefined;
};

async function seoul(svc: string, from: number, to: number): Promise<Row[]> {
  const key = process.env.SEOUL_OPEN_API_KEY;
  if (!key) throw new ApiError("no-key", "키 없음");
  const r = await fetch(
    `${BASE}/${encodeURIComponent(key)}/json/${svc}/${from}/${to}/`,
    { signal: AbortSignal.timeout(20000), cache: "no-store" },
  );
  if (!r.ok) throw new ApiError("no-response", `HTTP ${r.status}`);
  const j = await r.json();
  const root = j?.[svc];
  const code = root?.RESULT?.CODE ?? j?.RESULT?.CODE;
  if (code !== "INFO-000")
    throw new ApiError(
      "bad-response",
      String(root?.RESULT?.MESSAGE ?? j?.RESULT?.MESSAGE ?? "bad response"),
    );
  return root.row ?? [];
}

export const publicParking = createAdapter<
  { info: Row[]; live: Row[] },
  PublicParkingLot
>({
  key: "publicParking",
  ttl: 300,
  fetchLive: async () => {
    const info: Row[] = [];
    for (let s = 1; s <= 5000; s += 1000) {
      const rows = await seoul("GetParkInfo", s, s + 999);
      info.push(...rows);
      if (rows.length < 1000) break;
    }
    const live = await seoul("GetParkingInfo", 1, 1000);
    return { info, live };
  },
  normalize: ({ info, live }) => {
    const now = new Map(live.map((r) => [str(r.PKLT_CD), r]));
    const seen = new Set<string>();
    const out: PublicParkingLot[] = [];
    for (const r of info) {
      const id = str(r.PKLT_CD);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const total = Number(r.TPKCT) || 0;
      if (str(r.PKLT_KND_NM) === "노상 주차장" || total < MIN_SPACES) continue;
      const lat = Number(r.LAT);
      const lon = Number(r.LOT);
      const hasXY = lat > 0 && lon > 0;
      const addr = str(r.ADDR) ?? "";
      const d = hasXY ? distanceKm(lat, lon) : undefined;
      if (hasXY ? d! > MAX_KM : !NEXT_DONGS.test(addr)) continue;
      const l = now.get(id);
      const parked = l ? Number(l.NOW_PRK_VHCL_CNT) : NaN;
      out.push({
        id,
        name: str(r.PKLT_NM) ?? "",
        addr,
        total,
        parked: Number.isFinite(parked) ? parked : undefined,
        free: Number.isFinite(parked)
          ? Math.max(0, (Number(l!.TPKCT) || total) - parked)
          : undefined,
        updatedAt: l ? str(l.NOW_PRK_VHCL_UPDT_TM) : undefined,
        distanceKm: d === undefined ? undefined : Math.round(d * 10) / 10,
        lat: hasXY ? lat : undefined,
        lon: hasXY ? lon : undefined,
        paid: str(r.CHGD_FREE_NM) !== "무료",
        feeWon: Number(r.PRK_CRG) || undefined,
        feeMin: Number(r.PRK_HM) || undefined,
        dayMaxWon: Number(r.DLY_MAX_CRG) || undefined,
        weekday:
          hhmm(r.WD_OPER_BGNG_TM) &&
          `${hhmm(r.WD_OPER_BGNG_TM)}~${hhmm(r.WD_OPER_END_TM)}`,
        weekend:
          hhmm(r.WE_OPER_BGNG_TM) &&
          `${hhmm(r.WE_OPER_BGNG_TM)}~${hhmm(r.WE_OPER_END_TM)}`,
        tel: str(r.TELNO),
      });
    }
    // 공원과 맞닿은 동(거리 없음): 공원 주소와 같은 방이동·오륜동 → 강동구 둔촌·성내동, 같은 동 안에서는 큰 주차장 먼저.
    // 그다음 3km 안(가까운 순)
    const rank = (l: PublicParkingLot) =>
      l.distanceKm !== undefined
        ? 2
        : /송파구 (방이동|오륜동)/.test(l.addr)
          ? 0
          : 1;
    return out.sort(
      (a, b) =>
        rank(a) - rank(b) ||
        (a.distanceKm ?? 0) - (b.distanceKm ?? 0) ||
        b.total - a.total,
    );
  },
});
