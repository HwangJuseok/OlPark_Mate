/**
 * 2025 원본 → 동2·남2·북2 세 구역 재차(10분 칸 경계 시각). scripts/live-predict.ts 와 같은 정의.
 * 원본(data/raw/inout2025.csv, 행 단위)이 없거나 OLPARK_VALIDATION_ONLY=1 이면 집계본 data/validation/occ10-2025.csv 를 읽는다
 * (scripts/build-validation-data.ts 가 원본에서 만든 것과 같은 값).
 */
import { createReadStream, existsSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline";

export const BIN = 10;
export const RAW_INOUT2025 = "data/raw/inout2025.csv";
const AGG = "data/validation/occ10-2025.csv";
const GATES = /^(동2문|남2문|북2문)/;
const day0 = Date.parse("2025-01-01T00:00:00+09:00");
const gbin = (s: string) =>
  Math.floor(
    (Date.parse(s.replace(" ", "T") + "+09:00") - day0) / 60000 / BIN,
  );

/** 원본을 쓰지 않고 집계본을 쓰는가 */
export const readsAggregate = (path = RAW_INOUT2025) =>
  process.env.OLPARK_VALIDATION_ONLY === "1" || !existsSync(path);

const wrap = (occ: Int32Array, used: number) => ({
  occAt: (d: string, binOfDay: number) =>
    occ[
      Math.round((Date.parse(`${d}T00:00:00+09:00`) - day0) / 60000 / BIN) +
        binOfDay
    ],
  used,
  raw: occ,
});

/** gates=null 이면 모든 입구(공원 전체) */
export async function buildOcc3(
  path = RAW_INOUT2025,
  gates: RegExp | null = GATES,
  opts: { forceRaw?: boolean } = {},
) {
  if (!opts.forceRaw && readsAggregate(path)) {
    const lines = readFileSync(AGG, "utf8").trim().split(/\r?\n/).slice(1);
    const occ = new Int32Array(lines.length);
    lines.forEach((l, i) => {
      const c = l.split(",");
      occ[i] = Number(gates ? c[1] : c[2]);
    });
    const meta = JSON.parse(readFileSync("data/validation/meta.json", "utf8"));
    return wrap(occ, gates ? meta.vehiclesUsed.occ_3zone : meta.vehiclesUsed.occ_all);
  }
  const N = 366 * 144 + 144;
  const delta = new Int32Array(N + 1);
  const rl = createInterface({ input: createReadStream(path, "utf8") });
  let head: string[] | null = null;
  let iIn = -1,
    iOut = -1,
    iGate = -1;
  let used = 0;
  for await (const line of rl) {
    const c = line.split(",");
    if (!head) {
      head = c;
      for (const need of ["입차일시", "출차일시", "입구"])
        if (!head.includes(need)) throw new Error(`헤더에 ${need} 없음`);
      iIn = head.indexOf("입차일시");
      iOut = head.indexOf("출차일시");
      iGate = head.indexOf("입구");
      continue;
    }
    if ((gates && !gates.test(c[iGate] ?? "")) || !c[iIn] || !c[iOut]) continue;
    const a = gbin(c[iIn]) + 1;
    const b = gbin(c[iOut]) + 1;
    if (!(a >= 0 && b <= N && b >= a)) continue;
    delta[a]++;
    delta[b]--;
    used++;
  }
  const occ = new Int32Array(N + 1);
  for (let i = 1; i <= N; i++) occ[i] = occ[i - 1] + delta[i];
  return wrap(occ, used);
}

/** 시간별 입차 수(전체 입구) — 키 "YYYY-MM-DD HH" */
export async function hourlyEntries(path = RAW_INOUT2025) {
  const m = new Map<string, number>();
  if (readsAggregate(path)) {
    for (const l of readFileSync("data/validation/entries-hourly-2025.csv", "utf8").trim().split(/\r?\n/).slice(1)) {
      const [k, v] = l.split(",");
      m.set(k, Number(v));
    }
    return m;
  }
  const rl = createInterface({ input: createReadStream(path, "utf8") });
  let head: string[] | null = null;
  let iIn = -1;
  for await (const line of rl) {
    const c = line.split(",");
    if (!head) {
      head = c;
      iIn = head.indexOf("입차일시");
      continue;
    }
    const k = c[iIn]?.slice(0, 13);
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}
