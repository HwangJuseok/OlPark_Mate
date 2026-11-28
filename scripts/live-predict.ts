/**
 * 공연일 사전 고정 예측 — 실시간 주차 API(동2·남2·북2 구역 재차 대수)로 잴 수 있는 양으로 예측을 만든다.
 *
 * 왜 따로 만드나: 출차 모델(exit-model.json)의 곡선은 '공원 전체 출구의 초과 출차(평소 대비)'인데,
 * 실시간 API 는 동2·남2·북2 세 구역의 재차 대수 하나만 준다. 그래서 모델과 **같은 행사 표본(exit-samples.json)·같은 종료 정렬(endBin)·
 * 같은 그룹 규칙(규모|요일유형|날씨, 표본 3개 미만이면 넓힘)**을 쓰되, 양을 '세 구역 재차 감소량(10분)'으로 바꿔 계산한다.
 *  - 세 구역 재차(2025 원본): 입구가 동2문·남2문·북2문(CMB 포함)인 차량 중 그 시각에 들어와 있고 아직 안 나간 차량 수
 *  - 10분 출차(측정 가능한 양) = 그 10분 동안의 재차 감소량(입차가 있으면 그만큼 줄어든다 — 공연 후 입차는 적다고 가정)
 *
 * 사용: npx tsx --conditions=react-server --env-file=.env scripts/live-predict.ts 2026-11-29 --venue=kspodome --start=17:00 --runtime=130
 *   → data/live-scoring/<date>.prediction.json  (규칙: docs/live-scoring/<date>-rules.md, 해시: docs/live-scoring/<date>.md)
 */
import {
  createReadStream,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createInterface } from "node:readline";

const date = process.argv[2];
const arg = (n: string) =>
  process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
const venue = arg("venue") ?? "kspodome";
const start = arg("start");
const runtime = Number(arg("runtime"));
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") || !start || !runtime)
  throw new Error("사용: <date> --start=HH:MM --runtime=분 [--venue=kspodome]");

const BIN = 10;
const K = 12; // 종료 후 0~120분
const GATES = /^(동2문|남2문|북2문)/;
const day0 = Date.parse("2025-01-01T00:00:00+09:00");
const gbin = (s: string) =>
  Math.floor((Date.parse(s.replace(" ", "T") + "+09:00") - day0) / 60000 / BIN); // 2025-01-01 00:00 KST 부터 10분 칸
const pct = (a: number[], p: number) => {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y);
  const i = (s.length - 1) * p;
  return (
    s[Math.floor(i)] +
    (s[Math.ceil(i)] - s[Math.floor(i)]) * (i - Math.floor(i))
  );
};
const clock = (min: number) =>
  `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(Math.round(min) % 60).padStart(2, "0")}`;

type Sample = {
  date: string;
  scale: string;
  dayType: string;
  weather: string;
  endBin: number;
  venue?: string;
  seats?: number;
  set: string;
  endMethod: string;
};

async function main() {
  // 1) 2025 원본 → 세 구역 재차(10분 칸 경계 시각 기준)
  const N = 366 * 144 + 144;
  const delta = new Int32Array(N + 1);
  const rl = createInterface({
    input: createReadStream("data/raw/inout2025.csv", "utf8"),
  });
  let head: string[] | null = null;
  let used = 0;
  for await (const line of rl) {
    const c = line.split(",");
    if (!head) {
      head = c;
      for (const need of ["입차일시", "출차일시", "입구"])
        if (!head.includes(need)) throw new Error(`헤더에 ${need} 없음`);
      continue;
    }
    const iIn = head.indexOf("입차일시"),
      iOut = head.indexOf("출차일시"),
      iGate = head.indexOf("입구");
    if (!GATES.test(c[iGate] ?? "") || !c[iIn] || !c[iOut]) continue;
    const a = gbin(c[iIn]) + 1; // 들어온 칸의 끝부터 재차
    const b = gbin(c[iOut]) + 1; // 나간 칸의 끝부터 빠짐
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

  // 2) 행사 표본마다: 종료 후 10분 재차 감소량, 90% 감소 완료 시각, 공연 중 최대 재차
  const ex = JSON.parse(
    readFileSync("data/processed/exit-samples.json", "utf8"),
  ) as { samples: Sample[] };
  const RUN = Math.round(runtime / BIN);
  const rows = ex.samples.map((s) => {
    const drop = Array.from(
      { length: K },
      (_, k) => occAt(s.date, s.endBin + k) - occAt(s.date, s.endBin + k + 1),
    );
    // 90% 완료: 종료 무렵(종료 60분 전~30분 후) 최고점 → 그 뒤 다음 날 02:00 까지의 바닥값, 감소량의 90% 가 처음 이루어진 시각
    let pk = s.endBin - 6;
    for (let b = s.endBin - 6; b <= s.endBin + 3; b++)
      if (occAt(s.date, b) > occAt(s.date, pk)) pk = b;
    let floor = occAt(s.date, pk);
    for (let b = pk; b <= 144 + 12; b++)
      floor = Math.min(floor, occAt(s.date, b));
    const target = occAt(s.date, pk) - 0.9 * (occAt(s.date, pk) - floor);
    let done = pk;
    while (done <= 144 + 12 && occAt(s.date, done) > target) done++;
    const maxDuring = Math.max(
      ...Array.from({ length: RUN + 1 }, (_, i) =>
        occAt(s.date, s.endBin - RUN + i),
      ),
    );
    return { ...s, drop, clear90Min: (done - s.endBin) * BIN, maxDuring };
  });

  // 3) 오늘의 그룹: 규모(공연장)|요일유형|날씨(예보) — 앱의 출차 예보와 같은 규칙
  const { resolveVenue } = await import("../lib/tools/exit");
  const { dayType } = await import("../lib/time");
  const { loadWeather } = await import("../lib/data/weather");
  const v = resolveVenue(venue);
  const w = await loadWeather();
  const d = w?.data.days.find((x) => x.date === date);
  const weather =
    d && (d.sky === "rain" || d.sky === "snow" || (d.rainProb ?? 0) >= 60)
      ? "rain"
      : "clear";
  const dt = dayType(date);
  const key = `${v.scale}|${dt}|${weather}`;
  const tries = [
    key,
    `${v.scale}|*|${weather}`,
    `${v.scale}|${dt}|*`,
    `${v.scale}|*|*`,
    "*|*|*",
  ];
  let group = rows;
  let from = "*|*|*";
  for (const t of tries) {
    const [a, b, c] = t.split("|");
    const g = rows.filter(
      (s) =>
        (a === "*" || s.scale === a) &&
        (b === "*" || s.dayType === b) &&
        (c === "*" || s.weather === c),
    );
    if (g.length >= 3) {
      group = g;
      from = t;
      break;
    }
  }
  const curve = (pool: typeof rows, q: number) =>
    Array.from({ length: K }, (_, k) =>
      Math.round(
        pct(
          pool.map((s) => s.drop[k]),
          q,
        ),
      ),
    );
  const mean = Array.from({ length: K }, (_, k) =>
    Math.round(rows.reduce((a, s) => a + s.drop[k], 0) / rows.length),
  );
  const p50 = curve(group, 0.5);
  const p90 = curve(group, 0.9);
  const endMin = +start!.slice(0, 2) * 60 + +start!.slice(3, 5) + runtime;
  const argmax = (a: number[]) =>
    a.reduce((bi, x, i) => (x > a[bi] ? i : bi), 0);
  const clearModel = Math.round(
    pct(
      group.map((s) => s.clear90Min),
      0.5,
    ),
  );
  const clearBase = Math.round(
    pct(
      rows.map((s) => s.clear90Min),
      0.5,
    ),
  );

  const out = {
    date,
    venue: v.id,
    venueName: v.nameKo,
    show: {
      start,
      runtimeMin: runtime,
      scheduledEnd: clock(endMin),
      source:
        "KOPIS 공연 상세(요일별 시작 시각·러닝타임) — data/processed/kopis.json",
    },
    measuredQuantity:
      "동2·남2·북2 구역 재차 대수의 10분 감소량(실시간 주차 API parking_sum)",
    model: {
      name: "출차 모델과 같은 방법(행사 표본·종료 정렬·그룹 규칙) — 양만 세 구역 재차 감소량으로",
      group: key,
      groupUsed: from,
      groupEvents: group.length,
      weather,
      weatherFrom: d
        ? "기상청 예보(앱과 같은 규칙: 하늘 비·눈 또는 강수확률 60% 이상이면 비)"
        : "예보 없음 → 맑음",
      drop10: { p50, p90 },
      peakBin: {
        index: argmax(p50),
        window: `${clock(endMin + argmax(p50) * BIN)}~${clock(endMin + (argmax(p50) + 1) * BIN)}`,
      },
      clear90: { minutesAfterEnd: clearModel, at: clock(endMin + clearModel) },
      maxDuringShow: {
        p50: Math.round(
          pct(
            group.map((s) => s.maxDuring),
            0.5,
          ),
        ),
        p90: Math.round(
          pct(
            group.map((s) => s.maxDuring),
            0.9,
          ),
        ),
      },
    },
    baseline: {
      name: "행사일 평균 곡선(전체 행사 표본 평균) — 출차 모델 검증의 기준 모델과 같은 정의",
      events: rows.length,
      drop10: mean,
      peakBin: {
        index: argmax(mean),
        window: `${clock(endMin + argmax(mean) * BIN)}~${clock(endMin + (argmax(mean) + 1) * BIN)}`,
      },
      clear90: { minutesAfterEnd: clearBase, at: clock(endMin + clearBase) },
    },
    inputs: {
      raw: "data/raw/inout2025.csv(2025 입출차, 세 구역 입구 차량)",
      vehiclesUsed: used,
      samples: "data/processed/exit-samples.json",
      samplesTotal: rows.length,
    },
    createdAt: new Date().toISOString(),
  };
  mkdirSync("data/live-scoring", { recursive: true });
  writeFileSync(
    `data/live-scoring/${date}.prediction.json`,
    JSON.stringify(out, null, 1) + "\n",
  );
  console.log(
    JSON.stringify(
      {
        key,
        from,
        n: group.length,
        p50,
        p90,
        mean,
        peak: out.model.peakBin,
        clear: out.model.clear90,
        base: out.baseline.clear90,
        max: out.model.maxDuringShow,
        used,
      },
      null,
      1,
    ),
  );
}
void main();
