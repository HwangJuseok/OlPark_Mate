/** 2025 원본 → 동2·남2·북2 세 구역 재차(10분 칸 경계 시각). scripts/live-predict.ts 와 같은 정의 */
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

export const BIN = 10;
const GATES = /^(동2문|남2문|북2문)/;
const day0 = Date.parse("2025-01-01T00:00:00+09:00");
const gbin = (s: string) =>
  Math.floor(
    (Date.parse(s.replace(" ", "T") + "+09:00") - day0) / 60000 / BIN,
  );

/** gates=null 이면 모든 입구(공원 전체) */
export async function buildOcc3(path = "data/raw/inout2025.csv", gates: RegExp | null = GATES) {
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
  const occAt = (d: string, binOfDay: number) =>
    occ[
      Math.round((Date.parse(`${d}T00:00:00+09:00`) - day0) / 60000 / BIN) +
        binOfDay
    ];
  return { occAt, used };
}
