import { z } from "zod";
import { adapters } from "@/lib/data";
import { getStatuses } from "@/lib/data/adapter";
import { lastGoodParking, type ParkingLiveEx } from "@/lib/data/adapters/parkingLive";
import type { CongestionLevel, CongestionRecord } from "@/lib/data/types";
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
}

/** 혼잡도 이력에서 (요일유형, 시간대) 패턴을 계산 */
export function congestionProfile(records: CongestionRecord[], dt: "weekday" | "weekend", hour: number) {
  const zones = new Map<string, CongestionRecord[]>();
  for (const r of records) (zones.get(r.zone) ?? zones.set(r.zone, []).get(r.zone)!).push(r);
  const profiles: ZoneProfile[] = [];
  let full = 0;
  let tot = 0;
  for (const [zone, rs] of zones) {
    const near = rs.filter((r) => r.hour !== null && Math.abs(r.hour - hour) <= 1 && dayType(r.date) === dt);
    const typical: Record<CongestionLevel, number> = { smooth: 0, busy: 0, full: 0 };
    near.forEach((r) => typical[r.level]++);
    full += typical.full;
    tot += near.length;
    const last = [...rs].sort((a, b) => (a.date + a.rawTime).localeCompare(b.date + b.rawTime)).at(-1)!;
    const typicalLevel = near.length ? (Object.entries(typical).sort((a, b) => b[1] - a[1])[0][0] as CongestionLevel) : null;
    profiles.push({ zone, typical, typicalLevel, samples: near.length, lastLevel: last.level, lastDate: last.date });
  }
  profiles.sort((a, b) => a.zone.localeCompare(b.zone, "en", { numeric: true }));
  const dates = [...new Set(records.map((r) => r.date))].sort();
  return { zones: profiles, fullShareNow: tot ? full / tot : null, recordRange: { from: dates[0], to: dates.at(-1)!, days: dates.length } };
}

export const getParkingStatus = defineTool({
  name: "get_parking_status",
  title: "주차 현황",
  description:
    "실시간 주차 대수(동2·남2·북2 합계)와 주차장 혼잡도 이력 기반의 현재 시간대 예상 혼잡을 반환합니다. Real-time parked-car count plus typical congestion per lot for the current hour.",
  input: z.object({ lang: LangSchema }),
  async run({ lang }) {
    const [live, cong] = await Promise.all([adapters.parkingLive.load(), adapters.parkingCongestion.load()]);
    const hour = hourKST();
    const dt = dayType(todayKST());
    const prof = congestionProfile(cong.items, dt, hour);
    let cur: ParkingLiveEx | null = live.source.mode === "live" ? ((live.items[0] as ParkingLiveEx) ?? null) : null;
    if (!cur) {
      const st = getStatuses().find((x) => x.key === "parkingLive");
      cur = lastGoodParking(st?.errorKind === "maintenance" ? "maintenance" : "stale");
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
    };
    const occ = data.occupancyPct !== undefined ? data.occupancyPct : null;
    const pct = prof.fullShareNow === null ? null : Math.round(prof.fullShareNow * 100);
    if (pct === null) {
      const summary = L(lang, {
        ko: `지금 ${liveTotal ?? "?"}대가 주차 중이에요(동2·남2·북2 합계, 실시간). 이 시간대(${hour}시) 혼잡도 기록이 없어 최근 기록으로 보여 줘요.`,
        en: `${liveTotal ?? "?"} cars parked now (East2/South2/North2, live). No congestion records exist for ${hour}:00, so the latest record per lot is shown.`,
        ja: `現在 ${liveTotal ?? "?"}台 駐車中(リアルタイム)。この時間帯(${hour}時)の混雑記録がないため、最新記録を表示します。`,
        zh: `当前停车 ${liveTotal ?? "?"} 辆(实时)。该时段(${hour}点)无拥挤度记录，显示各停车场最新记录。`,
      });
      return { data, sources: [live.source, cong.source], summary, card: "parking" as const };
    }
    const summary = L(lang, {
      ko: `지금 ${liveTotal ?? "?"}대가 주차 중이에요(동2·남2·북2 합계${data.state === "maintenance" ? ", 점검 중이라 마지막 값" : data.state === "stale" ? ", 마지막 값" : ", 실시간"})${occ !== null ? `. 가장 붐볐던 때의 약 ${occ}% 수준이에요(추정)` : ""}. ${dt === "weekend" ? "주말" : "평일"} ${hour}시 무렵에는 구역의 ${pct ?? "-"}%가 만차였어요.`,
      en: `${liveTotal ?? "?"} cars parked now (East2/South2/North2${data.state === "ok" ? ", live" : ", last known"})${occ !== null ? `, est. occupancy ~${occ}%` : ""}. Historically ${pct ?? "-"}% of lot records are 'full' at ${hour}:00 on ${dt}s.`,
      ja: `現在 ${liveTotal ?? "?"}台 駐車中(東2・南2・北2、リアルタイム)。過去記録ではこの時間帯(${hour}時)の満車割合 ${pct ?? "-"}%。`,
      zh: `当前停车 ${liveTotal ?? "?"} 辆(东2·南2·北2，实时)。历史记录显示该时段(${hour}点)满车比例 ${pct ?? "-"}%。`,
    });
    return { data, sources: [live.source, cong.source], summary, card: "parking" };
  },
});
