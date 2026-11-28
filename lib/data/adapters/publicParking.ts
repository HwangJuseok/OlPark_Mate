import parkingFiles from "@/data/processed/parkingFiles.json";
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
 *  - 구청 주차장정보 파일(data/processed/parkingFiles.json, scripts/process-parking-files.ts): 송파구 21곳, 모두 좌표 있음.
 *    서울시 API 에서 좌표가 0 이던 구영 주차장의 거리를 여기서 채우고, API 에 없거나 1면으로만 나오던 주차장(위례성길 83면 등)을 더한다.
 * 고르는 법:
 *  1) 좌표가 있으면 공원 가운데에서 3km 안(서울시 API·구 파일)
 *  2) 좌표가 없으면 공원과 맞닿은 동(방이·오륜·둔촌·성내동)의 노외 주차장만 — 거리를 지어내지 않고 주소만 보여 준다
 *  공통: 20면 미만은 뺀다(서울시 API 의 노상 '1면' 행·거주자 우선 주차 등). 같은 주차장은 이름(구/시 표시 제외)이나 동·번지로 하나로 합친다.
 */
const BASE = "http://openapi.seoul.go.kr:8088";
const MAX_KM = 3;
const NEXT_DONGS = /(송파구 (방이동|오륜동))|(강동구 (둔촌동|성내동))/;
const MIN_SPACES = 20;

type FileLot = (typeof parkingFiles.items)[number];
const bare = (name: string) =>
  name.replace(/\s*\((구|시)\)$/, "").replace(/\s+/g, "");
/** "송파구 송파동 128-0" → "송파동 128" (번지 비교용) */
const lotNo = (addr: string) => {
  const m = addr.match(/(\S+동)\s*(\d+)(?:-(\d+))?/);
  return m
    ? `${m[1]} ${m[2]}${m[3] && m[3] !== "0" ? `-${m[3]}` : ""}`
    : undefined;
};
const round1 = (d: number) => Math.round(d * 10) / 10;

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
      if (total < MIN_SPACES) continue;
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
        distanceKm: d === undefined ? undefined : round1(d),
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
    // 구 파일: 같은 주차장이면 좌표·거리를 채우고, 없으면 3km 안의 것을 더한다
    for (const f of parkingFiles.items as FileLot[]) {
      if (f.total < MIN_SPACES) continue;
      const d = distanceKm(f.lat, f.lon);
      const same = out.find(
        (l) =>
          bare(l.name) === bare(f.name) ||
          (lotNo(l.addr) !== undefined && lotNo(l.addr) === lotNo(f.addr)),
      );
      if (same) {
        if (same.distanceKm === undefined)
          Object.assign(same, {
            lat: f.lat,
            lon: f.lon,
            distanceKm: round1(d),
          });
        if (same.disabled === undefined) same.disabled = f.disabled;
        continue;
      }
      if (d > MAX_KM) continue;
      out.push({
        id: f.id,
        name: f.name,
        addr: f.addr,
        total: f.total,
        distanceKm: round1(d),
        lat: f.lat,
        lon: f.lon,
        paid: f.paid,
        feeWon: f.feeWon,
        feeMin: f.feeMin,
        weekday: f.weekday,
        weekend: f.weekend,
        tel: f.tel,
        disabled: f.disabled,
      });
    }
    // 1.5km 안(거리 앎) → 공원과 같은 방이·오륜동(거리 모름) → 나머지 거리순 → 강동구 맞닿은 동(거리 모름). 같은 묶음 안에서는 가까운 순·큰 주차장 먼저
    const rank = (l: PublicParkingLot) =>
      l.distanceKm !== undefined
        ? l.distanceKm <= 1.5
          ? 0
          : 2
        : /송파구 (방이동|오륜동)/.test(l.addr)
          ? 1
          : 3;
    return out
      .filter((l) => l.distanceKm === undefined || l.distanceKm <= MAX_KM)
      .sort(
        (a, b) =>
          rank(a) - rank(b) ||
          (a.distanceKm ?? 0) - (b.distanceKm ?? 0) ||
          b.total - a.total,
      );
  },
});
