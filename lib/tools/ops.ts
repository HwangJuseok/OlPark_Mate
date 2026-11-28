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
import { defineTool, L } from "./types";
import { startTimesOn } from "@/lib/model/kopisSchedule";

const SCALE_RANK: Record<Scale, number> = { small: 0, medium: 1, large: 2 };
/** 안내 인력 산정(가정): 종료 후 10분 출차 p90 100대당 1명, 최소 2명 / 임시주차장: 점유 p50 이 추정 최대치의 90% 초과 시 */
const STAFF_PER_100_CARS = 1;
const OVERFLOW_SHARE = 0.9;

export interface OpsForecast {
  date: string;
  dayType: "weekday" | "weekend";
  events: { title: string; venue?: string; scale: Scale }[];
  scale: Scale | "none";
  occupancy: number[]; // 0~23시 점유 p50
  capacityEst: number;
  fullAt: string | null; // 추정 최대치 95% 도달 시각
  overflowAt: string | null;
  zones: { zone: string; fullFromHour: number | null; fullShare: number; near: boolean }[];
  staffing: { from: string; to: string; staff: number; reason: string }[];
  basis: "real" | "synthetic";
}

export async function opsForecast(date: string, lang: "ko" | "en" | "ja" | "zh") {
  const [model, cong, ev] = await Promise.all([loadExitModel(), adapters.parkingCongestion.load(), listEvents(date, date, lang)]);
  if (!model) throw new Error("exit model missing");
  const dt = dayType(date);
  const evs = ev.data.events.map((e) => ({ title: e.title, venue: e.venue, scale: (e.venue ? VENUE_MAP[e.venue]?.scale : "medium") ?? ("medium" as Scale) }));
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
    const basisNote = last ? (lang === "ko" ? " · KOPIS 일정" : " · KOPIS schedule") : lang === "ko" ? " · 시작 시각 가정" : " · assumed start";
    const peak = Math.max(...c.exits.p90);
    staffing.push({ from: clock(startMin - 120), to: clock(startMin), staff: Math.max(2, Math.ceil((peak * 0.6) / 100) * STAFF_PER_100_CARS), reason: (lang === "ko" ? "입차 안내(공연 시작 전 2시간)" : "Entry guidance (2h before start)") + basisNote });
    staffing.push({ from: clock(endMin), to: clock(endMin + 120), staff: Math.max(2, Math.ceil(peak / 100) * STAFF_PER_100_CARS), reason: (lang === "ko" ? `출차 유도(종료 후 10분 최대 ${peak}대 예상)` : `Exit guidance (up to ${peak} cars/10 min)`) + basisNote });
    if (ovIdx >= 0) staffing.push({ from: hh(Math.max(0, ovIdx - 1)), to: clock(endMin), staff: 2, reason: lang === "ko" ? "임시주차장 개방·안내" : "Open overflow lot" });
  }
  const data: OpsForecast = { date, dayType: dt, events: evs, scale, occupancy: occ, capacityEst: cap, fullAt: fullIdx >= 0 ? hh(fullIdx) : null, overflowAt: ovIdx >= 0 ? hh(ovIdx) : null, zones, staffing, basis: model.basis };
  return { data, sources: [...ev.sources, cong.source, ...modelSources(model)] as SourceMeta[] };
}

export const getOpsForecast = defineTool({
  name: "get_ops_forecast",
  title: "운영자 수요 예보",
  description:
    "운영자용: 날짜별 행사 규모로 시간대별 주차 점유·만차 예상시각, 주차구역별 만차 시작 시간대(혼잡도 이력), 안내 인력·임시주차장 필요 시점을 제안합니다. Operator demand forecast for a date.",
  input: z.object({ date: z.string().optional().describe("YYYY-MM-DD"), lang: LangSchema }),
  async run({ date, lang }) {
    const d = date ?? todayKST();
    const { data, sources } = await opsForecast(d, lang);
    const summary = L(lang, {
      ko: `${d} 행사 ${data.events.length}건(규모 ${data.scale}). 만차 예상 ${data.fullAt ?? "없음"}, 임시주차장 필요 ${data.overflowAt ?? "없음"}. 인력 제안: ${data.staffing.map((s) => `${s.from}~${s.to} ${s.staff}명`).join(", ") || "기본 운영"}.`,
      en: `${d}: ${data.events.length} events (scale ${data.scale}). Expected full: ${data.fullAt ?? "no"}, overflow lot: ${data.overflowAt ?? "no"}. Staff: ${data.staffing.map((s) => `${s.from}-${s.to} ×${s.staff}`).join(", ") || "standard"}.`,
      ja: `${d} 公演${data.events.length}件。満車予想 ${data.fullAt ?? "なし"}、臨時駐車場 ${data.overflowAt ?? "不要"}。`,
      zh: `${d} 活动${data.events.length}场。预计满车 ${data.fullAt ?? "无"}，临时停车场 ${data.overflowAt ?? "不需要"}。`,
    });
    return { data, sources, summary, card: "ops" };
  },
});

/** 갱신 주기 → 허용 지연 일수 */
const CYCLE_DAYS: Record<string, number> = { 실시간: 90, 월간: 45, 반기: 200, 연간: 400, "1회성": 100000 };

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
