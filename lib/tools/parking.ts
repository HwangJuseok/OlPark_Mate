import { z } from "zod";
import { adapters } from "@/lib/data";
import { getStatuses } from "@/lib/data/adapter";
import {
  calibration,
  lastGoodParking,
  type ParkingLiveEx,
} from "@/lib/data/adapters/parkingLive";
import { judgeParking, type ParkingJudgement } from "@/lib/data/parkingBaseline";
import { datasetInfo } from "@/lib/data/registry";
import type {
  SourceMeta,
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
  /** 혼잡 판단(F-07): 실시간 점유율(추정 수용량 대비, 혼잡·만차 기준) + 2025 같은 요일 유형·시간대 재차 분포와 공연일 하루 최대 대비. 혼잡도 기록이 없는 시간대·실시간 값을 못 받을 때도 채워진다 */
  judgement?: ParkingJudgement;
  /** 추정 혼잡률(%) — 분모는 2025 동시주차 최대(추정), 임계값은 혼잡도 CSV 대조 */
  occupancyPct?: number;
  level?: CongestionLevel;
  /** 판단 보류(D-084): 실시간 대수를 2025 기록과 견줄 수 없는 시간대라 혼잡·만차 단계(level)를 내지 않음. 대수(liveTotal)는 그대로 */
  held?: boolean;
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
  /** 지금 공원 주차장이 붐비는지: 판단 등급(judgement.level)이 '혼잡·만차' 이거나, 이 시간대 과거 기록의 30% 이상이 만차. 판단 보류(held)면 false */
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

type PLang = "ko" | "en" | "ja" | "zh";
const LEVEL_WORD: Record<CongestionLevel, Record<PLang, string>> = {
  smooth: { ko: "원활", en: "smooth (plenty of space)", ja: "空きあり", zh: "畅通" },
  busy: { ko: "혼잡", en: "busy", ja: "混雑", zh: "拥挤" },
  full: { ko: "만차에 가까움", en: "nearly full", ja: "ほぼ満車", zh: "接近满车" },
};
const DAY_WORD: Record<"weekday" | "weekend", Record<PLang, string>> = {
  weekday: { ko: "평일", en: "weekday", ja: "平日", zh: "工作日" },
  weekend: { ko: "주말·공휴일", en: "weekend/holiday", ja: "週末・祝日", zh: "周末·节假日" },
};
const VS_WORD: Record<NonNullable<ParkingJudgement["vsUsual"]>, Record<PLang, string>> = {
  lower: { ko: "적은 편이에요", en: "fewer than usual", ja: "少なめです", zh: "偏少" },
  similar: { ko: "비슷한 수준이에요", en: "about the usual level", ja: "ほぼ同じ水準です", zh: "差不多" },
  higher: { ko: "많은 편이에요", en: "more than usual", ja: "多めです", zh: "偏多" },
  muchHigher: { ko: "아주 많은 편이에요(상위 10%를 넘어요)", en: "much more than usual (above the top 10%)", ja: "かなり多めです(上位10%超)", zh: "明显偏多(超过前10%)" },
};
const num = (n: number) => n.toLocaleString("en-US");
/** 추정이 섞인 대수는 10대 단위로 말한다(D-085: 868 → 약 870) */
const r10 = (n: number) => Math.round(n / 10) * 10;

/**
 * 판단 문장(4개 언어 같은 내용) — 혼잡도 기록이 없는 시간대에도, 실시간 값을 못 받아도 "판단 불가"로 끝내지 않는다(F-07).
 * 숫자는 모두 judgement 필드에서 온다. 원인(예: 밤샘 주차)은 데이터에 없으므로 말하지 않는다.
 */
export function judgementText(j: ParkingJudgement, lang: PLang): string {
  const day = DAY_WORD[j.usual.dayType][lang];
  const u = j.usual;
  const cap = num(j.capacityEst);
  // 심야·이른 아침(D-084): 실시간 대수를 2025 기록과 견줄 수 없는 시간대라 혼잡·만차 단계를 내지 않는다(판단 보류). 대수는 앞 문장에 그대로 있다.
  // 이유는 제공 기관 설명(공공데이터포털 15168686 상세 — "장기 주차인경우에는 종료일이 표기가 되어 있지 않아 실제 주차대수정보가 정확하지 않을수 있습니다")만 옮긴다
  if (j.held || j.level === null) {
    const fl = num(j.liveFloor?.median ?? 0);
    const when = `${j.liveFloor?.date} ${j.liveFloor?.window}`;
    return {
      ko: ` 판단 보류 — 이 시간대(${day} ${u.hour}시)는 실시간 집계에 장기 주차가 섞여 있을 수 있어 혼잡 여부를 판단하지 않아요. 제공 기관 설명에 따르면 장기 주차는 종료일이 표기되지 않아 실제 주차 대수가 정확하지 않을 수 있어요. 실시간 집계는 심야에도 약 ${fl}대 아래로 잘 내려가지 않았고(${when} 실측), 2025 입출차 기록으로 센 ${day} ${u.hour}시 재차는 중앙값 ${num(u.median)}대예요.`,
      en: ` Verdict withheld — at this hour (${day}, ${u.hour}:00) the live count may include long-term parked cars, so we do not judge whether the lots are busy. According to the provider's description, long-term parking has no end date recorded, so the live count may not be accurate. The live counter rarely dropped below about ${fl} cars even late at night (measured ${when}), while the 2025 entry/exit records give a median of ${num(u.median)} cars for a ${day} at ${u.hour}:00.`,
      ja: ` 判断保留 — この時間帯(${day} ${u.hour}時)はリアルタイムの集計に長期駐車が含まれている可能性があるため、混雑かどうかを判断しません。提供機関の説明によると、長期駐車は終了日が記録されないため、実際の駐車台数が正確でない場合があります。リアルタイムの集計は深夜でも約${fl}台を下回りにくく(${when} 実測)、2025年の入出庫記録による${day} ${u.hour}時の台数は中央値 ${num(u.median)}台です。`,
      zh: ` 暂不判断 — 这个时段(${day} ${u.hour}点)的实时统计可能包含长期停放的车辆，因此不判断是否拥挤。根据提供机构的说明，长期停车未记录结束日期，实际停车数量可能不准确。实时统计在深夜也很少低于约${fl}辆(${when} 实测)，而2025年出入记录统计的${day} ${u.hour}点停车数中位数为 ${num(u.median)}辆。`,
    }[lang];
  }
  const lv = LEVEL_WORD[j.level][lang];
  // 낮(견줄 수 있는 시간대, D-085): 원시 대수(앞 문장)에서 장기 주차 추정분을 뺀 보정 대수로 단계·평소 대비·공연일 최대 대비를 말한다. 표시는 10대 단위로 반올림
  if (j.basis === "live" && j.correctedTotal !== undefined && j.longTermEst !== undefined) {
    const lt = num(r10(j.longTermEst));
    const ct = num(r10(j.correctedTotal));
    const date = j.liveFloor?.date ?? "";
    return {
      ko: ` 판단: ${lv} — 장기 주차 추정 약 ${lt}대를 빼면 약 ${ct}대로, 세 구역 추정 수용량 ${cap}대의 ${j.occupancyPct}%예요(혼잡 ${j.thresholds.busyPct}%·만차 ${j.thresholds.fullPct}%부터, 추정). 장기 주차 추정분은 ${date} 심야 실측에 근거한 추정이에요. 뺀 대수를 평소 ${day} ${u.hour}시(2025년 중앙값 ${num(u.median)}대, 상위 10%인 날 ${num(u.p90)}대)와 견주면 ${VS_WORD[j.vsUsual!].ko}. 공연 있는 날 하루 최대(중앙값 ${num(j.eventDayPeak.median)}대)의 약 ${j.pctOfEventDayPeak}%예요.`,
      en: ` Verdict: ${lv} — subtracting an estimated ~${lt} long-term parked cars leaves about ${ct} cars, ${j.occupancyPct}% of the estimated ${cap}-car capacity of the three zones (busy from ${j.thresholds.busyPct}%, full from ${j.thresholds.fullPct}%; estimate). The long-term parking figure is an estimate based on late-night live counts measured on ${date}. Compared with a usual ${day} at ${u.hour}:00 (2025 median ${num(u.median)} cars, top-10% days ${num(u.p90)}), the corrected count is ${VS_WORD[j.vsUsual!].en}. It is about ${j.pctOfEventDayPeak}% of a typical show-day peak (median ${num(j.eventDayPeak.median)} cars).`,
      ja: ` 判断: ${lv} — 長期駐車の推定 約${lt}台を差し引くと約${ct}台で、3区域の推定収容台数 ${cap}台の${j.occupancyPct}%です(混雑 ${j.thresholds.busyPct}%・満車 ${j.thresholds.fullPct}%から、推定)。長期駐車の推定分は${date}深夜の実測にもとづく推定です。差し引いた台数をふだんの${day} ${u.hour}時(2025年の中央値 ${num(u.median)}台、上位10%の日 ${num(u.p90)}台)と比べると${VS_WORD[j.vsUsual!].ja}。公演のある日の1日最大(中央値 ${num(j.eventDayPeak.median)}台)の約${j.pctOfEventDayPeak}%です。`,
      zh: ` 判断: ${lv} — 减去长期停放车辆估算约${lt}辆后约为${ct}辆，为三个区域估算容量 ${cap}辆的${j.occupancyPct}%(${j.thresholds.busyPct}%起为拥挤，${j.thresholds.fullPct}%起为满车，估算值)。长期停车估算值根据${date}深夜实测得出。扣除后的数量与平时${day} ${u.hour}点(2025年中位数 ${num(u.median)}辆，前10%的日子 ${num(u.p90)}辆)相比${VS_WORD[j.vsUsual!].zh}。约为有演出日单日最高值(中位数 ${num(j.eventDayPeak.median)}辆)的${j.pctOfEventDayPeak}%。`,
    }[lang];
  }
  if (j.basis === "live")
    return {
      ko: ` 판단: ${lv} — 세 구역 추정 수용량 ${cap}대의 약 ${j.occupancyPct}%예요(혼잡 ${j.thresholds.busyPct}%·만차 ${j.thresholds.fullPct}%부터, 추정). 평소 ${day} ${u.hour}시(2025년 중앙값 ${num(u.median)}대, 상위 10%인 날 ${num(u.p90)}대)와 견주면 ${VS_WORD[j.vsUsual!].ko}. 공연 있는 날 하루 최대(중앙값 ${num(j.eventDayPeak.median)}대)의 약 ${j.pctOfEventDayPeak}%예요.`,
      en: ` Verdict: ${lv} — about ${j.occupancyPct}% of the estimated ${cap}-car capacity of the three zones (busy from ${j.thresholds.busyPct}%, full from ${j.thresholds.fullPct}%; estimate). Compared with a usual ${day} at ${u.hour}:00 (2025 median ${num(u.median)} cars, top-10% days ${num(u.p90)}), this is ${VS_WORD[j.vsUsual!].en}. It is about ${j.pctOfEventDayPeak}% of a typical show-day peak (median ${num(j.eventDayPeak.median)} cars).`,
      ja: ` 判断: ${lv} — 3区域の推定収容台数 ${cap}台の約${j.occupancyPct}%です(混雑 ${j.thresholds.busyPct}%・満車 ${j.thresholds.fullPct}%から、推定)。ふだんの${day} ${u.hour}時(2025年の中央値 ${num(u.median)}台、上位10%の日 ${num(u.p90)}台)と比べると${VS_WORD[j.vsUsual!].ja}。公演のある日の1日最大(中央値 ${num(j.eventDayPeak.median)}台)の約${j.pctOfEventDayPeak}%です。`,
      zh: ` 判断: ${lv} — 约为三个区域估算容量 ${cap}辆的${j.occupancyPct}%(${j.thresholds.busyPct}%起为拥挤，${j.thresholds.fullPct}%起为满车，估算值)。与平时${day} ${u.hour}点(2025年中位数 ${num(u.median)}辆，前10%的日子 ${num(u.p90)}辆)相比${VS_WORD[j.vsUsual!].zh}。约为有演出日单日最高值(中位数 ${num(j.eventDayPeak.median)}辆)的${j.pctOfEventDayPeak}%。`,
    }[lang];
  return {
    ko: ` 대신 2025년 기록으로 판단하면: ${day} ${u.hour}시에는 보통 ${num(u.median)}대(상위 10%인 날 ${num(u.p90)}대)가 주차해 있었어요. 세 구역 추정 수용량 ${cap}대의 약 ${j.occupancyPct}%예요(혼잡 ${j.thresholds.busyPct}%·만차 ${j.thresholds.fullPct}%부터, 추정) → 평소 이 시간 판단: ${lv}. 공연 있는 날은 하루 최대가 중앙값 ${num(j.eventDayPeak.median)}대까지 올라가요.`,
    en: ` Judging from 2025 records instead: on a ${day} at ${u.hour}:00 there were usually ${num(u.median)} cars (top-10% days ${num(u.p90)}). That is about ${j.occupancyPct}% of the estimated ${cap}-car capacity of the three zones (busy from ${j.thresholds.busyPct}%, full from ${j.thresholds.fullPct}%; estimate) → usual verdict for this hour: ${lv}. On show days the daily peak reaches a median of ${num(j.eventDayPeak.median)} cars.`,
    ja: ` 代わりに2025年の記録で判断すると: ${day} ${u.hour}時はふだん ${num(u.median)}台(上位10%の日 ${num(u.p90)}台)が駐車していました。3区域の推定収容台数 ${cap}台の約${j.occupancyPct}%です(混雑 ${j.thresholds.busyPct}%・満車 ${j.thresholds.fullPct}%から、推定) → この時間帯のふだんの判断: ${lv}。公演のある日は1日最大が中央値 ${num(j.eventDayPeak.median)}台まで上がります。`,
    zh: ` 改用2025年记录判断: ${day} ${u.hour}点通常停有 ${num(u.median)}辆(前10%的日子 ${num(u.p90)}辆)，约为三个区域估算容量 ${cap}辆的${j.occupancyPct}%(${j.thresholds.busyPct}%起为拥挤，${j.thresholds.fullPct}%起为满车，估算值) → 这个时段平时的判断: ${lv}。有演出的日子单日最高值的中位数为 ${num(j.eventDayPeak.median)}辆。`,
  }[lang];
}

export const getParkingStatus = defineTool({
  name: "get_parking_status",
  title: "주차 현황",
  description:
    "실시간 주차 대수(동2·남2·북2 합계)와 혼잡 판단을 반환합니다: 세 구역 추정 수용량 대비 점유율(혼잡·만차 기준), 2025 입출차 기록의 같은 요일 유형·시간대 평소 대수(중앙값·상위 10%)와 견준 결과, 공연일 하루 최대 대비 비율(judgement), 주차장 혼잡도 이력의 시간대별 구역 패턴. Real-time parked-car count plus a congestion verdict (estimated occupancy, comparison with the usual count for this hour and day type in 2025 records, share of a typical show-day peak) and typical congestion per lot for the current hour. 공원 주차장이 붐비면 근처 공영주차장(서울시, 일부 실시간 빈자리)도 함께 반환합니다 / also returns nearby public parking lots (Seoul) to suggest when the park lots are busy.",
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
    const judgement = judgeParking(liveTotal, dt, hour, calibration()) ?? undefined;
    const data: ParkingData = {
      liveTotal,
      liveScope: cur?.scope ?? "동2·남2·북2",
      judgement,
      occupancyPct: cur?.occupancyPct,
      // 단계는 판단(judgement)과 같은 함수(liveLevel)에서 온다 — 판단 보류면 단계 없음(D-084)
      level: judgement?.basis === "live" ? (judgement.level ?? undefined) : cur?.level,
      held: judgement?.held || undefined,
      capacityEst: cur?.capacityEst,
      thresholds: cur?.thresholds,
      state: cur?.state,
      observedAt: cur?.observedAt,
      hour,
      dayType: dt,
      ...prof,
      publicLots: pub.items,
    };
    // 판단 보류(심야·이른 아침, D-084)면 붐빈다고 하지 않는다 — 같은 답에서 '판단하지 않아요'와 '붐비니 공영주차장'이 함께 나오지 않게
    data.parkBusy = data.held
      ? false
      : data.level === "busy" ||
        data.level === "full" ||
        judgement?.level === "busy" ||
        judgement?.level === "full" ||
        (prof.fullShareNow ?? 0) >= 0.3;
    // 출처: 응답에 실제로 쓴 값의 출처만 적는다.
    //  - 실시간 주차현황: 대수를 쓴 경우에만(못 받아 예시로 떨어진 출처를 적으면 "예시 데이터"라고 잘못 안내하게 된다)
    //  - 입출차정보(전체구역) 2025: 판단(judgement)의 평소 분포·공연일 최대를 이 기록의 집계(parking-hour-baseline.json)에서 가져왔다
    const baseInfo = datasetInfo("inout2025");
    const baselineSource: SourceMeta = { key: baseInfo.key, dataset: baseInfo.nameKo, provider: baseInfo.provider, url: baseInfo.url, fetchedAt: "2026-12-01", mode: "file", note: "2025 입출차 기록의 시간대별 세 구역 재차 집계(data/processed/parking-hour-baseline.json)" };
    const sources: SourceMeta[] = [...(liveTotal !== null ? [live.source] : []), ...(judgement ? [baselineSource] : []), cong.source, ...(pub.items.length ? [pub.source] : [])];
    const recs = data.parkBusy ? pickPublicLots(pub.items) : [];
    const recText = (lang: PLang) => {
      if (!recs.length) return "";
      const one = (l: PublicParkingLot) =>
        `${l.name}(${l.free !== undefined ? (lang === "ko" ? `빈자리 ${l.free}면` : lang === "en" ? `${l.free} free` : lang === "ja" ? `空き${l.free}台` : `空位${l.free}个`) : lang === "ko" ? `${l.total}면` : lang === "en" ? `${l.total} spaces` : lang === "ja" ? `${l.total}台` : `${l.total}个车位`}${l.distanceKm !== undefined ? `, ${l.distanceKm}km` : ""})`;
      const list = recs.map(one).join(", ");
      // 실시간 값으로 붐빈다고 본 것인지, 평소 기록으로 본 것인지 구분해 말한다
      const liveBusy = judgement?.basis === "live" ? judgement.level === "busy" || judgement.level === "full" : data.level === "busy" || data.level === "full";
      return {
        ko: liveBusy ? ` 공원 주차장이 붐비니 근처 공영주차장도 생각해 보세요: ${list}.` : ` 이 시간대는 붐비는 편이니 근처 공영주차장도 생각해 보세요: ${list}.`,
        en: liveBusy ? ` The park lots are busy — nearby public lots: ${list}.` : ` This hour tends to be busy — nearby public lots: ${list}.`,
        ja: liveBusy ? ` 公園の駐車場が混んでいるため、近くの公営駐車場もご検討ください: ${list}。` : ` この時間帯は混みやすいため、近くの公営駐車場もご検討ください: ${list}。`,
        zh: liveBusy ? ` 公园停车场拥挤，可考虑附近公营停车场: ${list}。` : ` 这个时段通常较拥挤，可考虑附近公营停车场: ${list}。`,
      }[lang];
    };
    const pct =
      prof.fullShareNow === null ? null : Math.round(prof.fullShareNow * 100);
    const stateKo = data.state === "maintenance" ? ", 점검 중이라 마지막 값" : data.state === "stale" ? ", 마지막 값" : ", 실시간";
    const head = L(lang, {
      ko: liveTotal == null ? "지금 실시간 주차 대수는 받을 수 없어요(동2·남2·북2 합계 기준)." : `지금 ${num(liveTotal)}대가 주차 중이에요(동2·남2·북2 합계${stateKo}).`,
      en: liveTotal == null ? "The live parking count is not available right now (East2/South2/North2 total)." : `${num(liveTotal)} cars are parked now (East2/South2/North2 total${data.state === "ok" ? ", live" : ", last known value"}).`,
      ja: liveTotal == null ? "現在、リアルタイムの駐車台数は取得できません(東2・南2・北2の合計)。" : `現在 ${num(liveTotal)}台 駐車中です(東2・南2・北2の合計${data.state === "ok" ? "、リアルタイム" : "、最後に取得した値"})。`,
      zh: liveTotal == null ? "目前无法获取实时停车数量(东2·南2·北2合计)。" : `当前停有 ${num(liveTotal)} 辆(东2·南2·北2合计${data.state === "ok" ? "，实时" : "，最后一次获取的数值"})。`,
    });
    // 구역별 혼잡도 기록(주차장 혼잡도 정보)이 이 시간대에 있으면 덧붙이고, 없으면 말하지 않는다 — 판단은 위 judgement 로 이미 내렸다
    const zoneTxt =
      pct === null
        ? ""
        : L(lang, {
            ko: ` 구역별 혼잡도 기록으로는 ${dt === "weekend" ? "주말" : "평일"} ${hour}시 무렵 구역의 ${pct}%가 만차였어요.`,
            en: ` In the per-lot congestion records, ${pct}% of lots were 'full' around ${hour}:00 on ${dt}s.`,
            ja: ` 区域別の混雑記録では、${dt === "weekend" ? "週末" : "平日"} ${hour}時ごろ区域の${pct}%が満車でした。`,
            zh: ` 分区拥挤记录显示，${dt === "weekend" ? "周末" : "工作日"} ${hour}点左右有${pct}%的区域满车。`,
          });
    const summary = head + (judgement ? judgementText(judgement, lang) : "") + zoneTxt + recText(lang);
    return { data, sources, summary, card: "parking" as const };
  },
});
