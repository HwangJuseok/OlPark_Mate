/**
 * 시간대별 주차 기준선 — "지금 대수가 평소 이 시간보다 많은가"를 판단하기 위한 집계(F-07, D-082).
 *  - 입력(읽기만, 보호 파일): data/validation/occ10-2025.csv 의 세 구역(동2·남2·북2 — 실시간 주차 API 와 같은 범위) 10분 재차,
 *    data/processed/_inout-incomplete-days.json(원본이 잘린 날), data/processed/event-days.json(2025 행사일)
 *  - 계산: 완전한 날마다 시간(0~23시)별 재차 평균(그 시간의 10분 경계값 6개) → 요일 유형(평일 / 주말·공휴일)별 분위수(25·50·75·90%).
 *    공연일 하루 최대: 행사일(완전한 날)마다 하루 최대 재차 → 중앙값·90%·최대
 *  - 심야 바닥값(liveNightFloor): 실전 채점 때 5분마다 받은 실시간 주차 기록(data/live-scoring/2026-11-29.csv, 읽기만)의 다음 날 01:00~01:55 값.
 *    실시간 집계는 심야에도 약 1,090대에서 거의 움직이지 않았는데, 입출차 기록으로 센 같은 시간 재차는 중앙값 220대 안팎이다.
 *    두 값은 집계 기준이 달라(원인은 데이터로 확인되지 않음) 평소 분포가 이 바닥값에 못 미치는 시간대에는 "평소보다 많다/적다"를 판단하지 않는다
 *  - 출력: data/processed/parking-hour-baseline.json (생성 시각을 넣지 않아 다시 만들어도 바이트가 같다)
 * 사용: npx tsx scripts/build-parking-baseline.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dayType } from "../lib/time";

const OUT = "data/processed/parking-hour-baseline.json";
/** 분위수(선형 보간 없이 가장 가까운 아래 순위 — calibrate-parking.ts 와 같은 정의) */
const pct = (a: number[], p: number) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))] : 0;
};

const lines = readFileSync("data/validation/occ10-2025.csv", "utf8").trim().split(/\r?\n/).slice(1);
const byDay = new Map<string, number[]>(); // 날짜 → 10분 칸 144개(세 구역 재차)
for (const l of lines) {
  const [ts, occ3] = l.split(",");
  const d = ts.slice(0, 10);
  if (!d.startsWith("2025-")) continue;
  const bin = +ts.slice(11, 13) * 6 + Math.floor(+ts.slice(14, 16) / 10);
  (byDay.get(d) ?? byDay.set(d, new Array(144).fill(NaN)).get(d)!)[bin] = Number(occ3);
}
const cut = new Set<string>(JSON.parse(readFileSync("data/processed/_inout-incomplete-days.json", "utf8")).days);
const eventDates = new Set<string>((JSON.parse(readFileSync("data/processed/event-days.json", "utf8")).eventDays as { date: string }[]).map((e) => e.date));
const days = [...byDay.keys()].sort().filter((d) => !cut.has(d) && byDay.get(d)!.every((v) => Number.isFinite(v)));

const hourMean = (d: string, h: number) => {
  const v = byDay.get(d)!.slice(h * 6, h * 6 + 6);
  return v.reduce((a, b) => a + b, 0) / v.length;
};
const hours = Object.fromEntries(
  (["weekday", "weekend"] as const).map((dt) => {
    const ds = days.filter((d) => dayType(d) === dt);
    return [
      dt,
      Array.from({ length: 24 }, (_, h) => {
        const v = ds.map((d) => Math.round(hourMean(d, h)));
        return { hour: h, n: v.length, p25: pct(v, 0.25), median: pct(v, 0.5), p75: pct(v, 0.75), p90: pct(v, 0.9) };
      }),
    ];
  }),
);
const peakOf = (d: string) => Math.max(...byDay.get(d)!);
const evPeaks = days.filter((d) => eventDates.has(d)).map(peakOf);
const otherPeaks = days.filter((d) => !eventDates.has(d)).map(peakOf);
// 실시간 집계의 심야 바닥값: 2026-11-30 01:00~01:55(공연 다음 날 새벽) 5분 간격 실측
const night = readFileSync("data/live-scoring/2026-11-29.csv", "utf8").trim().split(/\r?\n/).slice(1).map((l) => l.split(",")).filter((c) => c[0].startsWith("2026-11-30 01:") && c[2] === "ok").map((c) => Number(c[1]));
const out = {
  generatedBy: "npx tsx scripts/build-parking-baseline.ts",
  source: {
    dataset: "한국체육산업개발주식회사_올림픽공원 입출차정보(전체구역) 2025 — 집계본 data/validation/occ10-2025.csv(세 구역 10분 재차)",
    excluded: "data/processed/_inout-incomplete-days.json(원본이 잘린 날)",
    eventDays: "data/processed/event-days.json",
  },
  scope: "3zone",
  scopeLabel: "동2·남2·북2 세 구역(실시간 API parking_sum 과 같은 범위)",
  method: "완전한 날마다 그 시간의 10분 경계 재차 6개의 평균 → 요일 유형(평일 / 주말·공휴일)별 분위수. 분위수는 calibrate-parking.ts 와 같은 정의(아래 순위)",
  days: { complete: days.length, weekday: days.filter((d) => dayType(d) === "weekday").length, weekend: days.filter((d) => dayType(d) === "weekend").length, excluded: cut.size },
  hours,
  liveNightFloor: { date: "2026-11-30", window: "01:00~01:55", n: night.length, min: Math.min(...night), median: pct(night, 0.5), max: Math.max(...night), source: "data/live-scoring/2026-11-29.csv(실시간 주차현황 5분 간격 수집)", note: "실시간 집계는 심야에도 이 수준에서 거의 변하지 않았다. 입출차 기록으로 센 같은 시간 재차(위 hours)와 집계 기준이 다르다 — 원인은 데이터로 확인되지 않음" },
  eventDayPeak: { days: evPeaks.length, median: pct(evPeaks, 0.5), p90: pct(evPeaks, 0.9), max: Math.max(...evPeaks), note: "행사일(event-days.json) 가운데 완전한 날의 하루 최대 재차(10분 칸)" },
  otherDayPeak: { days: otherPeaks.length, median: pct(otherPeaks, 0.5), p90: pct(otherPeaks, 0.9), max: Math.max(...otherPeaks), note: "행사일이 아닌 완전한 날의 하루 최대 재차" },
};
writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
console.log(`심야 바닥값: ${JSON.stringify(out.liveNightFloor).slice(0, 90)}`);
console.log(`→ ${OUT}: 완전한 날 ${out.days.complete}일(평일 ${out.days.weekday} · 주말·공휴일 ${out.days.weekend}), 공연일 하루 최대 중앙값 ${out.eventDayPeak.median}대 · 최대 ${out.eventDayPeak.max}대`);
for (const dt of ["weekday", "weekend"] as const) console.log(dt, hours[dt].map((x) => `${x.hour}시 ${x.median}/${x.p90}`).join("  "));
