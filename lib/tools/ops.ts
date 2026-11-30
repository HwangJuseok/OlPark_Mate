import { DateArg } from "./args";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { adapters } from "@/lib/data";
import { getStatuses } from "@/lib/data/adapter";
import { datasetStatuses } from "@/lib/data/status";
import type { SourceMeta } from "@/lib/data/types";
import { VENUE_MAP } from "@/lib/data/venues";
import { loadExitModel, modelSources } from "@/lib/model/load";
import type { Scale } from "@/lib/model/types";
import { dayType, todayKST } from "@/lib/time";
import { listEvents } from "./events";
import { LangSchema } from "./events";
import { defineTool, koTitle, L } from "./types";
import { startTimesOn } from "@/lib/model/kopisSchedule";
import { fullProbability, nowcast, overlapping, showsOn, VENUE_SEATS, type Nowcast } from "@/lib/model/opsModels";
import { loadWeather } from "@/lib/data/weather";
import { nowKST } from "@/lib/time";

const SCALE_RANK: Record<Scale, number> = { small: 0, medium: 1, large: 2 };
/** 안내 인력 산정(가정): 종료 후 10분 출차 p90 100대당 1명, 최소 2명 / 임시주차장: 점유 p50 이 추정 최대치의 90% 초과 시 */
const STAFF_PER_100_CARS = 1;
const OVERFLOW_SHARE = 0.9;

export interface OpsForecast {
  date: string;
  dayType: "weekday" | "weekend";
  /** venueName·start(그날 시작 시각, KOPIS 요일별 시각이 있을 때)는 2026-12-01 에 덧붙인 필드(F-05) */
  events: { title: string; venue?: string; venueName?: string; start?: string; scale: Scale }[];
  scale: Scale | "none";
  occupancy: number[]; // 0~23시 점유 p50
  capacityEst: number;
  fullAt: string | null; // 추정 최대치 95% 도달 시각
  overflowAt: string | null;
  zones: { zone: string; fullFromHour: number | null; fullShare: number; near: boolean }[];
  staffing: { from: string; to: string; staff: number; reason: string }[];
  basis: "real" | "synthetic";
  /** 만차 확률(그날 아침 정보만 쓰는 사전 모델) */
  /** 고점유일(공원 전체 재차가 하루 중 한 번이라도 threshold 대 이상) 학습 기간 비율. 모델 확률은 평균을 이기지 못해 응답에 넣지 않는다(docs/ops-validation.md) */
  fullProb: { threshold: number; baseRate: number; doc: string } | null;
  /** 공연 겹침 경고: 서로 다른 공연장 시작 시각 ±60분 이내 */
  overlap: {
    shows: { title: string; venue: string; venueName: string; start: string; seats: number }[];
    seatsSum: number;
    overflowOpenAt: string;
    extraStaff: number;
    /** 권고 규칙(운영자 설정값). custom=false 면 기본값 예시 — 데이터에서 나온 값이 아니다(docs/ops-rules.md) */
    rule: { overflowLeadMin: number; extraStaffPerVenue: number; custom: boolean };
  } | null;
  /** 실시간 보정(공연 시작 +30분 ~ 종료 사이, 오늘만) */
  nowcast: Nowcast | null;
}

/** 행사 규모 값의 표기(4개 언어). 데이터 값(small·medium·large·none)은 그대로 두고 문장·화면에서만 바꿔 쓴다 */
export const SCALE_WORD: Record<Scale | "none", Record<"ko" | "en" | "ja" | "zh", string>> = {
  large: { ko: "대형", en: "large", ja: "大型", zh: "大型" },
  medium: { ko: "중형", en: "medium", ja: "中型", zh: "中型" },
  small: { ko: "소형", en: "small", ja: "小型", zh: "小型" },
  none: { ko: "없음", en: "none", ja: "なし", zh: "无" },
};

/** 겹침 권고 기본값(운영자가 바꿀 수 있는 예시 값, docs/ops-rules.md) */
export const OPS_RULE_DEFAULT = { overflowLeadMin: 120, extraStaffPerVenue: 2 };

export async function opsForecast(date: string, lang: "ko" | "en" | "ja" | "zh", opts: { overflowLeadMin?: number; extraStaffPerVenue?: number } = {}) {
  const lead = opts.overflowLeadMin ?? OPS_RULE_DEFAULT.overflowLeadMin;
  const perVenue = opts.extraStaffPerVenue ?? OPS_RULE_DEFAULT.extraStaffPerVenue;
  const custom = opts.overflowLeadMin !== undefined || opts.extraStaffPerVenue !== undefined;
  const [model, cong, ev] = await Promise.all([loadExitModel(), adapters.parkingCongestion.load(), listEvents(date, date, lang)]);
  if (!model) throw new Error("exit model missing");
  const dt = dayType(date);
  const evs = ev.data.events.map((e) => ({ title: koTitle(e.title, lang), venue: e.venue, venueName: e.venueName, start: startTimesOn(e.schedule, date).join("·") || undefined, scale: (e.venue ? VENUE_MAP[e.venue]?.scale : "medium") ?? ("medium" as Scale) }));
  const scale: OpsForecast["scale"] = evs.length ? evs.reduce((a, b) => (SCALE_RANK[b.scale] > SCALE_RANK[a.scale] ? b : a)).scale : "none";
  const occ = model.occupancy[`${scale}|${dt}`] ?? model.occupancy[`medium|${dt}`] ?? model.occupancy[`none|${dt}`] ?? [];
  const cap = model.occupancyCapacityEst;
  const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
  const fullIdx = occ.findIndex((o) => o >= cap * 0.95);
  const ovIdx = occ.findIndex((o) => o >= cap * OVERFLOW_SHARE);

  // 주차구역별: 같은 요일유형 혼잡도 기록에서 '만차' 비율이 50% 이상이 되는 첫 시간대
  const near = new Set(evs.flatMap((e) => (e.venue ? VENUE_MAP[e.venue]?.nearZones ?? [] : [])));
  const byZone = new Map<string, { h: number; full: boolean }[]>();
  cong.items.filter((r) => dayType(r.date) === dt && r.hour !== null).forEach((r) => (byZone.get(r.zone) ?? byZone.set(r.zone, []).get(r.zone)!).push({ h: r.hour!, full: r.level === "full" }));
  const zones = [...byZone.entries()]
    .map(([zone, rs]) => {
      let fullFromHour: number | null = null;
      for (let h = 6; h <= 22; h++) {
        const at = rs.filter((r) => r.h === h);
        if (at.length >= 2 && at.filter((r) => r.full).length / at.length >= 0.5) {
          fullFromHour = h;
          break;
        }
      }
      return { zone, fullFromHour, fullShare: Math.round((rs.filter((r) => r.full).length / rs.length) * 100) / 100, near: near.has(zone) };
    })
    .sort((a, b) => Number(b.near) - Number(a.near) || (a.fullFromHour ?? 99) - (b.fullFromHour ?? 99));

  const staffing: OpsForecast["staffing"] = [];
  if (scale !== "none") {
    const c = model.curves[`${scale}|${dt}|clear`];
    // 시작·종료: 그날 공연의 KOPIS 요일별 시작 시각(마지막 회차) + 러닝타임, 없으면 가정(평일 19시·주말 17시 시작, 22시·19시 종료)
    const timed = ev.data.events
      .map((e) => ({ st: startTimesOn(e.schedule, date), rt: e.runtimeMin }))
      .filter((x) => x.st.length)
      .map((x) => ({ start: x.st[x.st.length - 1], rt: x.rt }))
      .sort((a, b) => a.start.localeCompare(b.start));
    const last = timed[timed.length - 1];
    const startMin = last ? +last.start.slice(0, 2) * 60 + +last.start.slice(3, 5) : (dt === "weekend" ? 17 : 19) * 60;
    const endMin = last ? startMin + (last.rt ?? 150) : (dt === "weekend" ? 19 : 22) * 60;
    const clock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const basisNote = " · " + (last ? L(lang, { ko: "KOPIS 일정", en: "KOPIS schedule", ja: "KOPISの日程", zh: "KOPIS日程" }) : L(lang, { ko: "시작 시각 가정", en: "assumed start", ja: "開始時刻は仮定", zh: "开始时间为假设" }));
    const peak = Math.max(...c.exits.p90);
    staffing.push({ from: clock(startMin - 120), to: clock(startMin), staff: Math.max(2, Math.ceil((peak * 0.6) / 100) * STAFF_PER_100_CARS), reason: L(lang, { ko: "입차 안내(공연 시작 전 2시간)", en: "Entry guidance (2h before start)", ja: "入庫案内(開演前2時間)", zh: "入场引导(开演前2小时)" }) + basisNote });
    staffing.push({ from: clock(endMin), to: clock(endMin + 120), staff: Math.max(2, Math.ceil(peak / 100) * STAFF_PER_100_CARS), reason: L(lang, { ko: `출차 유도(종료 후 10분 최대 ${peak}대 예상)`, en: `Exit guidance (up to ${peak} cars/10 min)`, ja: `出庫誘導(終了後10分で最大${peak}台の見込み)`, zh: `离场引导(结束后10分钟最多约${peak}辆)` }) + basisNote });
    if (ovIdx >= 0) staffing.push({ from: hh(Math.max(0, ovIdx - 1)), to: clock(endMin), staff: 2, reason: L(lang, { ko: "임시주차장 개방·안내", en: "Open overflow lot", ja: "臨時駐車場の開放・案内", zh: "开放临时停车场并引导" }) });
  }
  // 만차 확률·겹침 경고·나우캐스트(docs/ops-validation.md · docs/nowcast-validation.md)
  const shows = showsOn(date, ev.data.events);
  const w = await loadWeather().catch(() => null);
  const wd = w?.data.days.find((x) => x.date === date);
  const rain = !!wd && (wd.sky === "rain" || wd.sky === "snow" || (wd.rainProb ?? 0) >= 60);
  const fp0 = await fullProbability(date, shows, rain).catch(() => null);
  const fullProb = fp0 ? { threshold: fp0.threshold, baseRate: fp0.baseRate, doc: "docs/ops-validation.md" } : null;
  // 겹침 경고는 대형 공연장(좌석 2,000석 이상)끼리만 — 만차 모델의 '동시 공연' 입력과 같은 정의
  const ov = overlapping(shows.filter((x) => x.venue && (VENUE_SEATS[x.venue] ?? 0) >= 2000));
  const clk = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const ovStarts = ov.flatMap((s) => s.starts).sort();
  const ovVenues = [...new Set(ov.map((s) => s.venue!))];
  const overlap = ov.length
    ? {
        shows: ov.map((s) => ({ title: koTitle(s.title, lang), venue: s.venue!, venueName: (lang === "ko" ? VENUE_MAP[s.venue!]?.nameKo : VENUE_MAP[s.venue!]?.nameEn) ?? s.venue!, start: s.starts.join("·"), seats: VENUE_SEATS[s.venue!] ?? 0 })),
        seatsSum: ovVenues.reduce((a, v) => a + (VENUE_SEATS[v] ?? 0), 0),
        // 권고: 운영자 설정 규칙(기본값 예시) — 임시주차장은 첫 공연 시작 lead 분 전 개방, 안내 인력은 겹친 공연장 1곳 추가마다 perVenue 명
        overflowOpenAt: clk(Math.max(0, +ovStarts[0].slice(0, 2) * 60 + +ovStarts[0].slice(3, 5) - lead)),
        extraStaff: perVenue * (ovVenues.length - 1),
        rule: { overflowLeadMin: lead, extraStaffPerVenue: perVenue, custom },
      }
    : null;
  let nc: Nowcast | null = null;
  if (date === todayKST()) {
    const now = nowKST();
    const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
    const target = shows.filter((s) => s.venue && s.starts.length && (VENUE_SEATS[s.venue] ?? 0) >= 2000).sort((a, b) => (VENUE_SEATS[b.venue!] ?? 0) - (VENUE_SEATS[a.venue!] ?? 0))[0];
    if (target) {
      const live = await adapters.parkingLive.load().catch(() => null);
      const sum = live?.source.mode === "live" ? (live.items[0]?.total ?? null) : null;
      const start = target.starts[target.starts.length - 1];
      const seats = overlap && overlap.shows.some((s) => s.venue === target.venue) ? overlap.seatsSum : (VENUE_SEATS[target.venue!] ?? 0);
      nc = await nowcast({ date, start, runtimeMin: target.runtimeMin ?? 150, seats, parkingSum: sum, nowMin }).catch(() => null);
    }
  }
  const data: OpsForecast = { date, dayType: dt, events: evs, scale, occupancy: occ, capacityEst: cap, fullAt: fullIdx >= 0 ? hh(fullIdx) : null, overflowAt: ovIdx >= 0 ? hh(ovIdx) : null, zones, staffing, basis: model.basis, fullProb, overlap, nowcast: nc };
  return { data, sources: [...ev.sources, cong.source, ...modelSources(model)] as SourceMeta[] };
}

export const getOpsForecast = defineTool({
  name: "get_ops_forecast",
  title: "운영자 수요 예보",
  description:
    "운영자용: 날짜별 행사 규모로 시간대별 주차 점유·만차 예상시각, 주차구역별 만차 시작 시간대(혼잡도 이력), 안내 인력·임시주차장 필요 시점을 제안합니다. 공연 겹침 경고(좌석 2,000석 이상 공연장끼리 시작 ±60분), 고점유일 기준 비율(2025 학습 기간), 공연 중에는 실시간 세 구역 재차로 보정한 종료 후 3시간 출차량(80% 구간)도 줍니다. Operator demand forecast for a date: overlap warning for concurrent shows with operator-set advice rules, the 2025 base rate of high-occupancy days, and a live nowcast of post-show exits during a show (promising in a pre-registered analysis, not confirmed).",
  input: z.object({
    date: DateArg.optional().describe("YYYY-MM-DD"),
    overflow_lead_min: z.number().min(0).max(360).optional().describe("겹침 권고: 첫 공연 시작 몇 분 전 임시주차장 개방(운영자 설정, 기본 120 — 데이터 근거 없는 예시 값)"),
    extra_staff_per_venue: z.number().min(0).max(20).optional().describe("겹침 권고: 겹친 공연장 1곳 추가마다 안내 인력 몇 명(운영자 설정, 기본 2 — 예시 값)"),
    lang: LangSchema,
  }),
  async run({ date, lang, overflow_lead_min, extra_staff_per_venue }) {
    const d = date ?? todayKST();
    const { data, sources } = await opsForecast(d, lang, { overflowLeadMin: overflow_lead_min, extraStaffPerVenue: extra_staff_per_venue });
    const fp = data.fullProb;
    const ov = data.overlap;
    const ovTxt = ov
      ? L(lang, {
          ko: ` ⚠ 공연 겹침: ${ov.shows.map((s) => `${s.title} @ ${s.venueName} ${s.start}`).join(" / ")} (좌석 합 ${ov.seatsSum.toLocaleString()}석). [운영자 겹침 규칙] 임시주차장 ${ov.overflowOpenAt} 개방 권고, 안내 인력 +${ov.extraStaff}명 — 첫 공연 시작 ${ov.rule.overflowLeadMin}분 전 개방·겹친 공연장 1곳당 +${ov.rule.extraStaffPerVenue}명(${ov.rule.custom ? "운영자 설정값" : "운영자가 정하는 기본값 예시, 데이터 근거 없음"}).`,
          en: ` ⚠ Overlapping shows: ${ov.shows.map((s) => `${s.title} @ ${s.venueName} ${s.start}`).join(" / ")} (${ov.seatsSum.toLocaleString()} seats combined). [Operator overlap rule] Open the overflow lot at ${ov.overflowOpenAt}, +${ov.extraStaff} staff — open ${ov.rule.overflowLeadMin} min before the first start, +${ov.rule.extraStaffPerVenue} staff per additional venue (${ov.rule.custom ? "operator-set" : "example default set by the operator, not derived from data"}).`,
          ja: ` ⚠ 公演重複: ${ov.shows.map((s) => `${s.title} @ ${s.venueName} ${s.start}`).join(" / ")} (座席計${ov.seatsSum.toLocaleString()})。[運営者の重複規則] 臨時駐車場${ov.overflowOpenAt}開放推奨、案内+${ov.extraStaff}名 — 開演${ov.rule.overflowLeadMin}分前開放・会場1か所ごとに+${ov.rule.extraStaffPerVenue}名(${ov.rule.custom ? "運営者設定" : "既定例、データ由来ではない"})。`,
          zh: ` ⚠ 演出重叠: ${ov.shows.map((s) => `${s.title} @ ${s.venueName} ${s.start}`).join(" / ")} (座位合计${ov.seatsSum.toLocaleString()})。[运营者重叠规则] 建议${ov.overflowOpenAt}开放临时停车场，引导人员+${ov.extraStaff} — 开演前${ov.rule.overflowLeadMin}分钟开放、每多一个场馆+${ov.rule.extraStaffPerVenue}人(${ov.rule.custom ? "运营者设定" : "默认示例，非数据得出"})。`,
        })
      : "";
    const fpTxt = fp
      ? L(lang, {
          ko: ` 고점유일(공원 전체 재차가 하루 중 한 번이라도 ${fp.threshold.toLocaleString()}대 이상, 주차장이 꽉 찼다는 뜻은 아님) 비율: 공연 있는 날 ${Math.round(fp.baseRate * 100)}%(2025 학습 기간, 위 '만차 예상'과 기준이 다름).`,
          en: ` High-occupancy days (park-wide ≥ ${fp.threshold.toLocaleString()} cars at any hour; not a full lot): ${Math.round(fp.baseRate * 100)}% of show days in the 2025 training period (different from 'expected full' above).`,
          ja: ` 高占有日(全体${fp.threshold.toLocaleString()}台以上、満車の意味ではない)の公演日の割合 ${Math.round(fp.baseRate * 100)}%(2025学習期間)。`,
          zh: ` 高占用日(全园${fp.threshold.toLocaleString()}辆以上，不代表停满)在演出日的比例 ${Math.round(fp.baseRate * 100)}%(2025训练期)。`,
        })
      : "";
    const nc = data.nowcast;
    const ncTxt = nc
      ? L(lang, {
          ko: ` 실시간 보정(${nc.input.at} 세 구역 ${nc.input.parkingSum}대, 평소 ${nc.input.typical}대): 종료 후 3시간(${nc.window}) 출차 약 ${nc.total3h}대(80% 구간 ${nc.pi80[0]}~${nc.pi80[1]}). 사전 등록 분석에서는 평균 곡선보다 오차가 작았지만 연속 공연 묶음 단위 재분석에서는 확정되지 않았어요.`,
          en: ` Live nowcast (${nc.input.at}: ${nc.input.parkingSum} cars in 3 zones vs usual ${nc.input.typical}): ~${nc.total3h} cars leave in the 3 h after the end (${nc.window}; 80% interval ${nc.pi80[0]}–${nc.pi80[1]}). Lower error than the average curve in a pre-registered analysis, not confirmed by a conservative re-analysis by consecutive-show runs.`,
          ja: ` 実時間補正: 終了後3時間の出庫 約${nc.total3h}台(80%区間 ${nc.pi80[0]}~${nc.pi80[1]})。事前登録分析では平均曲線より誤差が小さいが、連続公演単位の再分析では未確定。`,
          zh: ` 实时修正: 结束后3小时驶出约${nc.total3h}辆(80%区间 ${nc.pi80[0]}~${nc.pi80[1]})。预先登记分析中误差低于平均曲线，但按连续演出分组的再分析未能确认。`,
        })
      : "";
    // 두 판단의 출처를 나눈다: [점유 모델] 같은 규모·요일 행사일의 시간대별 점유 곡선 / [운영자 겹침 규칙] 공연이 겹칠 때 운영자가 정한 규칙
    const summary0 = L(lang, {
      ko: `${d} 행사 ${data.events.length}건(규모 ${SCALE_WORD[data.scale].ko}). [점유 모델 기준] 만차 예상 ${data.fullAt ?? "없음"}, 임시주차장 ${data.overflowAt ? `${data.overflowAt}부터 필요` : "불필요"}(이 모델은 공연 겹침을 따로 반영하지 않음). 인력 제안: ${data.staffing.map((s) => `${s.from}~${s.to} ${s.staff}명`).join(", ") || "기본 운영"}.`,
      en: `${d}: ${data.events.length} events (scale ${data.scale}). [Occupancy model] Expected full: ${data.fullAt ?? "no"}; overflow lot: ${data.overflowAt ? `needed from ${data.overflowAt}` : "not needed"} (this model does not account for overlapping shows). Staff: ${data.staffing.map((s) => `${s.from}-${s.to} ×${s.staff}`).join(", ") || "standard"}.`,
      ja: `${d} 公演${data.events.length}件(規模 ${SCALE_WORD[data.scale].ja})。[占有モデル基準] 満車予想 ${data.fullAt ?? "なし"}、臨時駐車場 ${data.overflowAt ? `${data.overflowAt}から必要` : "不要"}(公演の重複は反映しない)。`,
      zh: `${d} 活动${data.events.length}场(规模 ${SCALE_WORD[data.scale].zh})。[占用模型] 预计满车 ${data.fullAt ?? "无"}，临时停车场 ${data.overflowAt ? `${data.overflowAt}起需要` : "不需要"}(该模型不考虑演出重叠)。`,
    });
    const summary = summary0 + ovTxt + fpTxt + ncTxt;
    return { data, sources, summary, card: "ops" };
  },
});

/** 갱신 주기 → 허용 지연 일수 */
const CYCLE_DAYS: Record<string, number> = { 실시간: 90, 상시: 90, 월간: 45, 반기: 200, 연간: 400, "1회성": 100000 };

export const getDataQualityReport = defineTool({
  name: "get_data_quality_report",
  title: "데이터 품질 진단",
  description:
    "연결된 데이터셋별 연결 상태(live/file/fixture), 건수, 최종 수정일·갱신 지연, API 응답 상태(오류·지연시간), 결측(출차일시 누락 등)과 원본 품질 이슈를 진단합니다. Data quality report.",
  input: z.object({ lang: LangSchema }),
  async run({ lang }) {
    const [statuses, model] = await Promise.all([datasetStatuses(), loadExitModel()]);
    const fileQ = await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "data/processed/_quality-file.json"), "utf8").then((t) => JSON.parse(t).datasets as Record<string, { rows: number; kept: number; issues: string[] }>).catch(() => ({}) as Record<string, { rows: number; kept: number; issues: string[] }>);
    const api = new Map(getStatuses().map((s) => [s.key, s]));
    const today = todayKST();
    const rows = statuses.map((s) => {
      const lagDays = s.info.modified ? Math.round((Date.parse(today) - Date.parse(s.info.modified)) / 86400000) : null;
      const allowed = s.info.cycle ? CYCLE_DAYS[s.info.cycle] : undefined;
      const a = api.get(s.info.key);
      return {
        key: s.info.key,
        tier: s.info.tier,
        name: lang === "ko" ? s.info.nameKo : s.info.nameEn,
        mode: s.mode,
        count: s.count,
        // 실시간 호출이 연결 확인용 1행뿐인 데이터(입출차 2025)는 count 가 건수가 아니다 — 그 뜻을 함께 준다(F-13)
        countNote: s.info.countNote?.[lang],
        modified: s.info.modified,
        cycle: s.info.cycle,
        lagDays,
        stale: lagDays !== null && allowed !== undefined && lagDays > allowed,
        liveError: a?.liveError,
        latencyMs: a?.latencyMs,
        issues: fileQ[s.info.key]?.issues ?? [],
        rows: fileQ[s.info.key]?.rows,
      };
    });
    const missing = model ? { records: model.inputs.records, excludedMissingExit: model.inputs.excludedMissingExit, share: Math.round((model.inputs.excludedMissingExit / Math.max(1, model.inputs.records)) * 10000) / 100, basis: model.basis } : null;
    const kspo = rows.filter((r) => r.tier !== "X");
    const summary = L(lang, {
      ko: `한국체육산업개발 데이터 ${kspo.length}종: live ${kspo.filter((r) => r.mode === "live").length} · file ${kspo.filter((r) => r.mode === "file").length} · fixture ${kspo.filter((r) => r.mode === "fixture").length}. 갱신 지연 ${rows.filter((r) => r.stale).length}종. 입출차 출차일시 누락 ${missing?.share ?? "-"}%${missing?.basis === "synthetic" ? "(합성)" : ""}.`,
      en: `${kspo.length} KSPO datasets: live ${kspo.filter((r) => r.mode === "live").length}, file ${kspo.filter((r) => r.mode === "file").length}, fixture ${kspo.filter((r) => r.mode === "fixture").length}. ${rows.filter((r) => r.stale).length} stale. Missing exit time ${missing?.share ?? "-"}%.`,
      ja: `データ${kspo.length}種: live ${kspo.filter((r) => r.mode === "live").length}・file ${kspo.filter((r) => r.mode === "file").length}・fixture ${kspo.filter((r) => r.mode === "fixture").length}。更新遅延 ${rows.filter((r) => r.stale).length}種。`,
      zh: `数据${kspo.length}种: live ${kspo.filter((r) => r.mode === "live").length}·file ${kspo.filter((r) => r.mode === "file").length}·fixture ${kspo.filter((r) => r.mode === "fixture").length}。更新延迟 ${rows.filter((r) => r.stale).length}种。`,
    });
    return { data: { generatedAt: new Date().toISOString(), rows, missingExit: missing }, sources: [], summary, card: "quality" };
  },
});
