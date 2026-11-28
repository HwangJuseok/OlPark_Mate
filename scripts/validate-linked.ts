/**
 * 연계 데이터 '주차대수' 교차검증 — 2025 입출차 원본(data/raw/inout2025.csv)으로 시간대별 '주차 중 차량 수'를 직접 계산해 비교.
 *  - 시각 t 의 주차 중 차량 = 입차일시 ≤ t < 출차일시 인 차량 수 (출차일시 없으면 연말까지 주차로 간주하지 않고 제외)
 *  - 월별로 연계 주차대수 / 계산값 비율의 중앙값을 보고, 전체 중앙값에서 크게 벗어난 달을 표시
 * 결과: data/processed/_validate-linked.json, 콘솔 요약
 * 사용: npx tsx scripts/validate-linked.ts
 */
import { createReadStream, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import type { LinkedRow } from "../lib/data/types";

async function main() {
  const linked = JSON.parse(readFileSync("data/processed/linked.json", "utf8")).items as LinkedRow[];
  // 시간 단위 입차(+1)/출차(-1) 이벤트 누적
  const delta = new Map<string, number>(); // key: YYYY-MM-DDTHH
  const gates: Record<string, number> = {};
  let rows = 0;
  let noExit = 0;
  const rl = createInterface({ input: createReadStream("data/raw/inout2025.csv", "utf8") });
  let header = true;
  for await (const line of rl) {
    if (header) {
      header = false;
      continue;
    }
    const [, ein, eout, , gout] = line.split(","); // 4번째 열(입차 게이트)은 쓰지 않음
    if (!ein) continue;
    rows++;
    if (gout) gates[gout] = (gates[gout] ?? 0) + 1;
    if (!eout) {
      noExit++;
      continue;
    }
    // 입차 시각이 속한 시(hour)의 다음 정시부터 주차 중으로 셈 → 정시 스냅샷 기준
    const hIn = ein.slice(0, 13);
    const hOut = eout.slice(0, 13);
    delta.set(hIn, (delta.get(hIn) ?? 0) + 1);
    delta.set(hOut, (delta.get(hOut) ?? 0) - 1);
  }
  const keys = [...delta.keys()].sort();
  const occ = new Map<string, number>();
  let cur = 0;
  // 시간 순서대로 빈 시간대 포함 누적
  for (let t = Date.parse(`${keys[0].slice(0, 10)}T00:00:00Z`); t <= Date.parse(`${keys.at(-1)!.slice(0, 10)}T23:00:00Z`); t += 3600e3) {
    const k = new Date(t).toISOString().slice(0, 13).replace("T", " ");
    cur += delta.get(k) ?? 0;
    occ.set(k, cur);
  }
  const byMonth: Record<string, number[]> = {};
  const pairs: { ts: string; linked: number; computed: number }[] = [];
  for (const r of linked) {
    if (r.parked === null) continue;
    const c = occ.get(`${r.date} ${String(r.hour).padStart(2, "0")}`);
    if (c === undefined || c <= 0) continue;
    pairs.push({ ts: r.ts, linked: r.parked, computed: c });
    (byMonth[r.date.slice(0, 7)] ??= []).push(r.parked / c);
  }
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const overall = med(pairs.map((p) => p.linked / p.computed));
  const months = Object.fromEntries(Object.entries(byMonth).map(([m, v]) => [m, { n: v.length, ratioMedian: Math.round(med(v) * 100) / 100, flag: Math.abs(med(v) / overall - 1) > 0.5 }]));
  // 상관계수
  const xs = pairs.map((p) => p.linked);
  const ys = pairs.map((p) => p.computed);
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  const mx = mean(xs);
  const my = mean(ys);
  const r = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / Math.sqrt(xs.reduce((s, x) => s + (x - mx) ** 2, 0) * ys.reduce((s, y) => s + (y - my) ** 2, 0));
  const out = { generatedAt: new Date().toISOString(), inoutRows: rows, inoutNoExit: noExit, pairs: pairs.length, overallRatio: Math.round(overall * 100) / 100, correlation: Math.round(r * 1000) / 1000, months, exitGates: gates };
  writeFileSync("data/processed/_validate-linked.json", JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ ...out, exitGates: Object.keys(gates).length }, null, 1));
}
void main();
