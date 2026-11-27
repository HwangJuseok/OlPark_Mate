/**
 * 실시간 주차 혼잡률(%) 보정 — 수용 대수(주차면 수) 공식 데이터가 없어 '추정'으로 산출.
 *  분모(추정 최대 동시주차): 1순위 입출차(inout) 실데이터 모델의 동시주차 98분위(exit-model basis=real)
 *                          2순위 연계 데이터 '주차대수'(2025 시간대별 주차 중 차량, 같은 입출차 시스템) 연간 최대·99분위
 *  임계값: 주차장 혼잡도 CSV(원활/혼잡/만차)를 같은 날짜·시각의 연계 '주차대수'와 맞대어 등급별 분포 → 인접 등급 중앙값의 중간점
 * 결과: data/processed/parking-calibration.json
 * 사용: npx tsx scripts/calibrate-parking.ts
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { CongestionRecord, LinkedRow } from "../lib/data/types";
import type { ExitModel } from "../lib/model/types";

const pct = (a: number[], p: number) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))] : 0;
};

function main() {
  // 검증에서 비정상(±1 순차 변화)으로 판정된 레코드는 제외
  const linked = (JSON.parse(readFileSync("data/processed/linked.json", "utf8")).items as LinkedRow[]).filter((r) => !r.suspect);
  const parked = linked.map((r) => r.parked).filter((x): x is number => x !== null);
  const model = existsSync("data/processed/exit-model.json") ? (JSON.parse(readFileSync("data/processed/exit-model.json", "utf8")) as ExitModel) : null;
  // 입출차 실데이터라도 1년 가까이(300일 이상) 덮어야 연중 최대치로 볼 수 있음 — 2024-07 한 달치만 공개된 상태에서는 연계 데이터 사용
  const inoutDays = model ? Math.round((Date.parse(model.validation.holdout.split("~")[1]) - Date.parse(model.validation.holdout.split("~")[0])) / 86400000 / 0.25) : 0;
  const useInout = model?.basis === "real" && inoutDays >= 300;
  const linkedMax = Math.max(...parked);
  const linkedP99 = pct(parked, 0.99);
  const capacity = useInout ? model!.occupancyCapacityEst : linkedMax;

  // 혼잡도 등급 ↔ 같은 시각 주차대수
  const cong = JSON.parse(readFileSync("data/processed/parkingCongestion.json", "utf8")).items as CongestionRecord[];
  const byTs = new Map(linked.map((r) => [`${r.date}T${String(r.hour).padStart(2, "0")}`, r.parked]));
  const byLevel: Record<string, number[]> = { smooth: [], busy: [], full: [] };
  let matched = 0;
  for (const c of cong) {
    if (c.hour === null) continue;
    const v = byTs.get(`${c.date}T${String(c.hour).padStart(2, "0")}`);
    if (v === null || v === undefined) continue;
    byLevel[c.level].push(v);
    matched++;
  }
  const med = Object.fromEntries(Object.entries(byLevel).map(([k, v]) => [k, v.length ? pct(v, 0.5) : null])) as Record<string, number | null>;
  const toPct = (v: number) => Math.round((v / capacity) * 100);
  // 인접 등급 중앙값의 중간점. 표본이 없거나 순서가 뒤집히면 기본값(가정) 사용
  let busyAt = med.smooth !== null && med.busy !== null ? toPct((med.smooth + med.busy) / 2) : 55;
  let fullAt = med.busy !== null && med.full !== null ? toPct((med.busy + med.full) / 2) : 80;
  const ordered = med.smooth !== null && med.busy !== null && med.full !== null && med.smooth < med.busy && med.busy < med.full;
  if (!ordered || busyAt >= fullAt) {
    busyAt = 55;
    fullAt = 80;
  }
  const out = {
    generatedAt: new Date().toISOString(),
    capacityEst: capacity,
    basis: useInout ? "inout(입출차 실데이터) 동시주차 98분위" : `연계 데이터 '주차대수'(2025 시간대별 주차 중 차량) 연간 최대${model?.basis === "real" ? " — 입출차 실데이터는 한 달치(2024-07)라 연중 최대로 쓰기 어려움" : ""}`,
    linked: { max: linkedMax, p99: linkedP99, maxAt: linked.find((r) => r.parked === linkedMax)?.ts },
    thresholds: { busyPct: busyAt, fullPct: fullAt, method: ordered ? "혼잡도 CSV 등급별 같은 시각 주차대수 중앙값의 중간점" : "등급별 표본 부족/역전 → 가정값(55%·80%)" },
    congestionJoin: { matched, perLevel: Object.fromEntries(Object.entries(byLevel).map(([k, v]) => [k, { n: v.length, median: med[k], medianPct: med[k] !== null ? toPct(med[k]!) : null }])) },
    caveat: "실시간 parking_sum 은 동2·남2·북2 구역 합계이고 연계 '주차대수'는 전체구역 기준일 수 있어 범위가 다를 수 있음(추정)",
  };
  writeFileSync("data/processed/parking-calibration.json", JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 1));
}
main();
