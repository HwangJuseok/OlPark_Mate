import { z } from "zod";
import { adapters } from "@/lib/data";
import { getStatuses } from "@/lib/data/adapter";
import {
  lastGoodParking,
  type ParkingLiveEx,
} from "@/lib/data/adapters/parkingLive";
import type {
  CongestionLevel,
  CongestionRecord,
  PublicParkingLot,
} from "@/lib/data/types";
import { dayType, hourKST, todayKST } from "@/lib/time";
import { LangSchema } from "./events";
import { defineTool, L } from "./types";

export interface ZoneProfile {
  zone: string;
  /** 같은 요일유형·시간대(±1h) 과거 기록의 등급 분포 */
  typical: Record<CongestionLevel, number>;
  typicalLevel: CongestionLevel | null;
  samples: number;
  lastLevel: CongestionLevel;
  lastDate: string;
}

export interface ParkingData {
  liveTotal: number | null;
  liveScope: string;
  /** 추정 혼잡률(%) — 분모는 2025 동시주차 최대(추정), 임계값은 혼잡도 CSV 대조 */
  occupancyPct?: number;
  level?: CongestionLevel;
  capacityEst?: number;
  thresholds?: { busyPct: number; fullPct: number };
  state?: ParkingLiveEx["state"];
  observedAt?: string;
  zones: ZoneProfile[];
  /** 전체 구역 기준 지금 시간대 '만차' 비율(과거 기록) */
  fullShareNow: number | null;
  hour: number;
  dayType: "weekday" | "weekend";
  recordRange: { from: string; to: string; days: number };
  /** 공원 근처 공영주차장(서울시). parkBusy 면 카드에서 펼쳐 보여 주고 요약 문장에도 넣는다 */
  publicLots?: PublicParkingLot[];
  /** 지금 공원 주차장이 붐비는지: 실시간 '혼잡·만차' 이거나, 이 시간대 과거 기록의 30% 이상이 만차 */
  parkBusy?: boolean;
}

/** 붐빌 때 먼저 권할 공영주차장: 실시간으로 빈자리가 0인 곳은 빼고 앞에서 3곳 */
export function pickPublicLots(lots: PublicParkingLot[] = [], n = 3) {
  return lots.filter((l) => l.free === undefined || l.free > 0).slice(0, n);
}

/** 혼잡도 이력에서 (요일유형, 시간대) 패턴을 계산 */
export function congestionProfile(
  records: CongestionRecord[],
  dt: "weekday" | "weekend",
  hour: number,
) {
  const zones = new Map<string, CongestionRecord[]>();
  for (const r of records)
    (zones.get(r.zone) ?? zones.set(r.zone, []).get(r.zone)!).push(r);
  const profiles: ZoneProfile[] = [];
  let full = 0;
  let tot = 0;
  for (const [zone, rs] of zones) {
    const near = rs.filter(
      (r) =>
        r.hour !== null &&
        Math.abs(r.hour - hour) <= 1 &&
        dayType(r.date) === dt,
    );
    const typical: Record<CongestionLevel, number> = {
      smooth: 0,
      busy: 0,
      full: 0,
    };
    near.forEach((r) => typical[r.level]++);
    full += typical.full;
    tot += near.length;
    const last = [...rs]
      .sort((a, b) => (a.date + a.rawTime).localeCompare(b.date + b.rawTime))
      .at(-1)!;
    const typicalLevel = near.length
      ? (Object.entries(typical).sort(
          (a, b) => b[1] - a[1],
        )[0][0] as CongestionLevel)
      : null;
    profiles.push({
      zone,
      typical,
      typicalLevel,
      samples: near.length,
      lastLevel: last.level,
      lastDate: last.date,
    });
  }
  profiles.sort((a, b) =>
    a.zone.localeCompare(b.zone, "en", { numeric: true }),
  );
  const dates = [...new Set(records.map((r) => r.date))].sort();
  return {
    zones: profiles,
    fullShareNow: tot ? full / tot : null,
    recordRange: { from: dates[0], to: dates.at(-1)!, days: dates.length },
  };
}

export const getParkingStatus = defineTool({
  name: "get_parking_status",
  title: "주차 현황",
  description:
    "실시간 주차 대수(동2·남2·북2 합계)와 주차장 혼잡도 이력 기반의 현재 시간대 예상 혼잡을 반환합니다. Real-time parked-car count plus typical congestion per lot for the current hour. 공원 주차장이 붐비면 근처 공영주차장(서울시, 일부 실시간 빈자리)도 함께 반환합니다 / also returns nearby public parking lots (Seoul) to suggest when the park lots are busy.",
  input: z.object({ lang: LangSchema }),
  async run({ lang }) {
    const [live, cong, pub] = await Promise.all([
      adapters.parkingLive.load(),
      adapters.parkingCongestion.load(),
      adapters.publicParking.load(),
    ]);
    const hour = hourKST();
    const dt = dayType(todayKST());
    const prof = congestionProfile(cong.items, dt, hour);
    let cur: ParkingLiveEx | null =
      live.source.mode === "live"
        ? ((live.items[0] as ParkingLiveEx) ?? null)
        : null;
    if (!cur) {
      const st = getStatuses().find((x) => x.key === "parkingLive");
      cur = lastGoodParking(
        st?.errorKind === "maintenance" ? "maintenance" : "stale",
      );
    }
    const liveTotal = cur?.total ?? null;
    const data: ParkingData = {
      liveTotal,
      liveScope: cur?.scope ?? "동2·남2·북2",
      occupancyPct: cur?.occupancyPct,
      level: cur?.level,
      capacityEst: cur?.capacityEst,
      thresholds: cur?.thresholds,
      state: cur?.state,
      observedAt: cur?.observedAt,
      hour,
      dayType: dt,
      ...prof,
      publicLots: pub.items,
    };
    data.parkBusy =
      data.level === "busy" ||
      data.level === "full" ||
      (prof.fullShareNow ?? 0) >= 0.3;
    const sources = pub.items.length
      ? [live.source, cong.source, pub.source]
      : [live.source, cong.source];
    const recs = data.parkBusy ? pickPublicLots(pub.items) : [];
    const recText = (lang: "ko" | "en" | "ja" | "zh") => {
      if (!recs.length) return "";
      const one = (l: PublicParkingLot) =>
        `${l.name}(${l.free !== undefined ? (lang === "ko" ? `빈자리 ${l.free}면` : lang === "en" ? `${l.free} free` : lang === "ja" ? `空き${l.free}台` : `空位${l.free}个`) : lang === "ko" ? `${l.total}면` : lang === "en" ? `${l.total} spaces` : lang === "ja" ? `${l.total}台` : `${l.total}个车位`}${l.distanceKm !== undefined ? `, ${l.distanceKm}km` : ""})`;
      const list = recs.map(one).join(", ");
      return {
        ko: ` 공원 주차장이 붐비니 근처 공영주차장도 생각해 보세요: ${list}.`,
        en: ` The park lots are busy — nearby public lots: ${list}.`,
        ja: ` 公園の駐車場が混んでいるため、近くの公営駐車場もご検討ください: ${list}。`,
        zh: ` 公园停车场拥挤，可考虑附近公营停车场: ${list}。`,
      }[lang];
    };
    const occ = data.occupancyPct !== undefined ? data.occupancyPct : null;
    const pct =
      prof.fullShareNow === null ? null : Math.round(prof.fullShareNow * 100);
    if (pct === null) {
      const summary = L(lang, {
        ko: `${liveTotal == null ? "지금 실시간 주차 대수는 받을 수 없어요(동2·남2·북2 합계 기준)." : `지금 ${liveTotal}대가 주차 중이에요(동2·남2·북2 합계, 실시간).`} 이 시간대(${hour}시) 혼잡도 기록이 없어 최근 기록으로 보여 줘요.`,
        en: `${liveTotal == null ? "Live parking count is not available right now (East2/South2/North2 total)." : `${liveTotal} cars parked now (East2/South2/North2, live).`} No congestion records exist for ${hour}:00, so the latest record per lot is shown.`,
        ja: `${liveTotal == null ? "現在、リアルタイムの駐車台数は取得できません。" : `現在 ${liveTotal}台 駐車中(リアルタイム)。`}この時間帯(${hour}時)の混雑記録がないため、最新記録を表示します。`,
        zh: `${liveTotal == null ? "目前无法获取实时停车数量。" : `当前停车 ${liveTotal} 辆(实时)。`}该时段(${hour}点)无拥挤度记录，显示各停车场最新记录。`,
      });
      return {
        data,
        sources,
        summary: summary + recText(lang),
        card: "parking" as const,
      };
    }
    const summary = L(lang, {
      ko: `${liveTotal == null ? "지금 실시간 주차 대수는 받을 수 없어요" : `지금 ${liveTotal}대가 주차 중이에요`}(동2·남2·북2 합계${data.state === "maintenance" ? ", 점검 중이라 마지막 값" : data.state === "stale" ? ", 마지막 값" : ", 실시간"})${occ !== null ? `. 세 구역 기준 가장 붐볐던 때의 약 ${occ}% 수준이에요(추정)` : ""}. ${dt === "weekend" ? "주말" : "평일"} ${hour}시 무렵에는 구역의 ${pct ?? "-"}%가 만차였어요.`,
      en: `${liveTotal == null ? "Live parking count unavailable" : `${liveTotal} cars parked now`} (East2/South2/North2${data.state === "ok" ? ", live" : ", last known"})${occ !== null ? `, est. occupancy ~${occ}% of the busiest level for these three zones` : ""}. Historically ${pct ?? "-"}% of lot records are 'full' at ${hour}:00 on ${dt}s.`,
      ja: `${liveTotal == null ? "現在、リアルタイムの駐車台数は取得できません" : `現在 ${liveTotal}台 駐車中`}(東2・南2・北2)。過去記録ではこの時間帯(${hour}時)の満車割合 ${pct ?? "-"}%。`,
      zh: `${liveTotal == null ? "目前无法获取实时停车数量" : `当前停车 ${liveTotal} 辆`}(东2·南2·北2)。历史记录显示该时段(${hour}点)满车比例 ${pct ?? "-"}%。`,
    });
    return { data, sources, summary: summary + recText(lang), card: "parking" };
  },
});
