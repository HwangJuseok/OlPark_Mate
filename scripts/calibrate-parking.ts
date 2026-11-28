/**
 * 실시간 주차 혼잡률(%) 보정 — 실시간 API(parking_sum)와 **같은 범위(동2·남2·북2 세 구역)**로 분모와 기준을 계산한다.
 *  - 분모(추정 최대 동시주차): 2025 입출차 기록 중 입구가 동2문·남2문·북2문인 차량의 10분 재차(scripts/_occ3.ts, 원본 없으면 data/validation 집계본),
 *    완전한 날(잘린 131일 제외)의 하루 최대값 98분위
 *  - 혼잡·만차 기준: 주차장 혼잡도 CSV(원활/혼잡/만차)를 같은 날짜·시각(그 시간 끝)의 세 구역 재차와 맞대어 등급별 중앙값 → 인접 등급 중앙값의 중간점
 *  - 예전 값(공원 전체 입구 기준 3,279대·55%·69%)은 previous 로 남긴다(범위가 달라 실시간 값과 맞지 않았다)
 * 결과: data/processed/parking-calibration.json
 * 사용: npx tsx scripts/calibrate-parking.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { CongestionRecord } from "../lib/data/types";
import { buildOcc3 } from "./_occ3";

const pct = (a: number[], p: number) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))] : 0;
};

async function main() {
  const prev = JSON.parse(readFileSync("data/processed/parking-calibration.json", "utf8"));
  const previous = prev.scope === "3zone" ? prev.previous : { capacityEst: prev.capacityEst, busyPct: prev.thresholds.busyPct, fullPct: prev.thresholds.fullPct, basis: prev.basis, scope: "공원 전체 입구" };
  const { occAt } = await buildOcc3();
  const cut = new Set<string>(JSON.parse(readFileSync("data/processed/_inout-incomplete-days.json", "utf8")).days);
  const days: string[] = [];
  for (let t = Date.parse("2025-01-01T00:00:00Z"); t <= Date.parse("2025-12-31T00:00:00Z"); t += 86400e3) {
    const d = new Date(t).toISOString().slice(0, 10);
    if (!cut.has(d)) days.push(d);
  }
  const dailyMax = days.map((d) => Math.max(...Array.from({ length: 144 }, (_, b) => occAt(d, b))));
  const capacity = Math.round(pct(dailyMax, 0.98));

  const cong = JSON.parse(readFileSync("data/processed/parkingCongestion.json", "utf8")).items as CongestionRecord[];
  const ok = new Set(days);
  const byLevel: Record<string, number[]> = { smooth: [], busy: [], full: [] };
  let matched = 0;
  for (const c of cong) {
    if (c.hour === null || !ok.has(c.date)) continue;
    byLevel[c.level].push(occAt(c.date, (c.hour + 1) * 6)); // 그 시간이 끝날 때의 세 구역 재차(연계 데이터와 같은 시점 정의)
    matched++;
  }
  const med = Object.fromEntries(Object.entries(byLevel).map(([k, v]) => [k, v.length ? pct(v, 0.5) : null])) as Record<string, number | null>;
  const toPct = (v: number) => Math.round((v / capacity) * 100);
  const ordered = med.smooth !== null && med.busy !== null && med.full !== null && med.smooth < med.busy && med.busy < med.full;
  const busyAt = ordered ? toPct((med.smooth! + med.busy!) / 2) : null;
  const fullAt = ordered ? toPct((med.busy! + med.full!) / 2) : null;
  if (!ordered || busyAt === null || fullAt === null || busyAt >= fullAt) throw new Error(`세 구역 기준 등급 순서가 맞지 않음: ${JSON.stringify(med)}`);
  const out = {
    generatedAt: new Date().toISOString(),
    scope: "3zone",
    scopeLabel: "동2·남2·북2 세 구역(실시간 API parking_sum 과 같은 범위)",
    capacityEst: capacity,
    basis: `2025 입출차 중 동2문·남2문·북2문 입구 차량의 10분 재차, 완전한 날 ${days.length}일의 하루 최대값 98분위`,
    thresholds: { busyPct: busyAt, fullPct: fullAt, method: "주차장 혼잡도 CSV 등급별 같은 시각(그 시간 끝) 세 구역 재차 중앙값의 인접 등급 중간점" },
    congestionJoin: { matched, perLevel: Object.fromEntries(Object.entries(byLevel).map(([k, v]) => [k, { n: v.length, median: med[k], medianPct: med[k] !== null ? toPct(med[k]!) : null }])) },
    previous,
    note: "혼잡도 CSV 등급은 주차구역(P1~P11)별 기록이고, 세 구역 합계와 1:1 대응하지 않는다. 기준은 '그 시각 어느 구역이 그 등급이었을 때의 세 구역 합계' 분포에서 나온 근사다.",
    generatedBy: "npx tsx scripts/calibrate-parking.ts",
  };
  writeFileSync("data/processed/parking-calibration.json", JSON.stringify(out, null, 2) + "\n");
  console.log(JSON.stringify(out, null, 1));
}
void main();
