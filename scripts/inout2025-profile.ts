/**
 * 2025 입출차 원본의 월별 규모·주간 점유 패턴 + 연계 데이터 '주차대수'와의 정확 일치율
 * (validate-linked 에서 비율 1.00·상관 1.000 → 연계 주차대수가 이 원본에서 계산된 값인지 확인)
 * 사용: npx tsx scripts/inout2025-profile.ts
 */
import { createReadStream, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import type { LinkedRow } from "../lib/data/types";

async function main() {
  const byMonth: Record<string, { entries: number; noExit: number; sameDayExit: number }> = {};
  const delta = new Map<string, number>();
  const rl = createInterface({ input: createReadStream("data/raw/inout2025.csv", "utf8") });
  let header = true;
  for await (const line of rl) {
    if (header) {
      header = false;
      continue;
    }
    const [, ein, eout] = line.split(",");
    if (!ein) continue;
    const m = (byMonth[ein.slice(0, 7)] ??= { entries: 0, noExit: 0, sameDayExit: 0 });
    m.entries++;
    if (!eout) {
      m.noExit++;
      continue;
    }
    if (eout.slice(0, 10) === ein.slice(0, 10)) m.sameDayExit++;
    const hIn = ein.slice(0, 13);
    const hOut = eout.slice(0, 13);
    delta.set(hIn, (delta.get(hIn) ?? 0) + 1);
    delta.set(hOut, (delta.get(hOut) ?? 0) - 1);
  }
  const keys = [...delta.keys()].sort();
  const occ = new Map<string, number>();
  let cur = 0;
  for (let t = Date.parse(`${keys[0].slice(0, 10)}T00:00:00Z`); t <= Date.parse(`${keys.at(-1)!.slice(0, 10)}T23:00:00Z`); t += 3600e3) {
    const k = new Date(t).toISOString().slice(0, 13).replace("T", " ");
    cur += delta.get(k) ?? 0;
    occ.set(k, cur);
  }
  // 월별 낮(10~17시) 주차 중 차량 중앙값 (원본 기준)
  const day: Record<string, number[]> = {};
  for (const [k, v] of occ) {
    const h = Number(k.slice(11, 13));
    if (h >= 10 && h <= 17) (day[k.slice(0, 7)] ??= []).push(v);
  }
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  // 연계 데이터와 정확 일치
  const linked = JSON.parse(readFileSync("data/processed/linked.json", "utf8")).items as LinkedRow[];
  let exact = 0;
  let total = 0;
  let suspectExact = 0;
  let suspectTotal = 0;
  for (const r of linked) {
    if (r.parked === null) continue;
    const c = occ.get(`${r.date} ${String(r.hour).padStart(2, "0")}`);
    if (c === undefined) continue;
    total++;
    if (c === r.parked) exact++;
    if (r.suspect) {
      suspectTotal++;
      if (c === r.parked) suspectExact++;
    }
  }
  const months = Object.fromEntries(Object.entries(byMonth).sort().map(([m, v]) => [m, { ...v, daytimeMedianParked: day[m] ? med(day[m]) : null }]));
  const out = { generatedAt: new Date().toISOString(), linkedExactMatch: { exact, total, pct: Math.round((exact / total) * 1000) / 10 }, suspectExactMatch: { exact: suspectExact, total: suspectTotal }, months };
  writeFileSync("data/processed/_inout2025-profile.json", JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out.linkedExactMatch), JSON.stringify(out.suspectExactMatch));
  for (const [m, v] of Object.entries(months)) console.log(m, `입차 ${v.entries.toLocaleString()}`, `당일출차 ${Math.round((v.sameDayExit / v.entries) * 100)}%`, `낮 주차중앙값 ${v.daytimeMedianParked}`);
}
void main();
