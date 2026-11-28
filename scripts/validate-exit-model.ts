/**
 * 출차 모델 검증 확장 — 기준 모델 3개 · 지표 3개 · 행사 단위 부트스트랩(4,000회, 시드 고정) · Holm 보정 · 2024-07 외부 검증
 * 입력: data/processed/exit-samples.json(2025, build-exit-model 이 내보낸 행사 표본: train/holdout)
 *       data/processed/exit-samples-2024.json(2024-07 원본에서 같은 방법으로 감지: build-exit-model --input=data/raw/inout.csv --samples-only=…)
 * 홀드아웃(2025-09-13~)은 평가에만 쓴다: 모든 방법은 학습 표본(train)만 보고 예측한다.
 * 출력: data/processed/exit-validation.json, docs/exit-curve-validation.md (종합은 docs/model-validation.md — scripts/build-validation-summary.ts)
 * 사용: npx tsx scripts/validate-exit-model.ts
 */
import { readFileSync, writeFileSync } from "node:fs";

type S = {
  date: string;
  title: string;
  venue?: string;
  scale: string;
  dayType: string;
  weather: string;
  endBin: number;
  endMethod: string;
  exc: number[];
  scaleNoKopis: string;
  seats?: number;
  set?: string;
};
const K = 12;
const BIN = 10;
const MIN_GROUP = 3;
const B = 4000;
const SEED = 20261129;

const pct = (a: number[], p: number) => {
  const s = [...a].sort((x, y) => x - y);
  const i = (s.length - 1) * p;
  return (
    s[Math.floor(i)] +
    (s[Math.ceil(i)] - s[Math.floor(i)]) * (i - Math.floor(i))
  );
};
const keyOf = (s: { scale: string; dayType: string; weather: string }) =>
  `${s.scale}|${s.dayType}|${s.weather}`;
const groupFor = (pool: S[], key: string) => {
  const [sc, dt, w] = key.split("|");
  for (const t of [
    key,
    `${sc}|*|${w}`,
    `${sc}|${dt}|*`,
    `${sc}|*|*`,
    "*|*|*",
  ]) {
    const [a, b, c] = t.split("|");
    const items = pool.filter(
      (s) =>
        (a === "*" || s.scale === a) &&
        (b === "*" || s.dayType === b) &&
        (c === "*" || s.weather === c),
    );
    if (items.length >= MIN_GROUP || t === "*|*|*") return items;
  }
  return pool;
};
const median = (items: S[]) =>
  Array.from({ length: K }, (_, k) =>
    Math.round(
      pct(
        items.map((x) => x.exc[k]),
        0.5,
      ),
    ),
  );
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();

type Pred = (pool: S[], s: S) => { curve: number[]; note?: string };
const METHODS: Record<string, { label: string; f: Pred }> = {
  chosen: {
    label: "채택: KOPIS 좌석 수로 규모를 정한 그룹 중앙값(kopisScale)",
    f: (pool, s) => ({ curve: median(groupFor(pool, keyOf(s))) }),
  },
  mean: {
    label: "기준 a: 행사일 평균 곡선",
    f: (pool) => ({
      curve: Array.from({ length: K }, (_, k) =>
        Math.round(pool.reduce((a, x) => a + x.exc[k], 0) / pool.length),
      ),
    }),
  },
  prev: {
    label: "기준 b: 직전 같은 공연장·같은 요일 행사 곡선 재사용",
    f: (pool, s) => {
      const before = pool
        .filter((x) => x.date < s.date)
        .sort((a, b) => b.date.localeCompare(a.date));
      const cand = before.length
        ? before
        : [...pool].sort((a, b) => b.date.localeCompare(a.date)); // 2024 외부 검증: 2025 표본 중 가장 최근
      const tries: [string, S | undefined][] = [
        [
          "같은 공연장·같은 요일",
          s.venue
            ? cand.find(
                (x) => x.venue === s.venue && dow(x.date) === dow(s.date),
              )
            : undefined,
        ],
        [
          "같은 공연장",
          s.venue ? cand.find((x) => x.venue === s.venue) : undefined,
        ],
        ["같은 요일", cand.find((x) => dow(x.date) === dow(s.date))],
      ];
      const hit = tries.find(([, x]) => x);
      return hit
        ? { curve: hit[1]!.exc, note: hit[0] }
        : { curve: METHODS.mean.f(pool, s).curve, note: "평균으로 대체" };
    },
  },
  seat: {
    label:
      "기준 c: 좌석 수만으로 규모 조정(좌석 1석당 곡선 × 좌석 수, 기존 seatScaled)",
    f: (pool, s) => {
      const ws = pool.filter((x) => x.seats);
      if (!s.seats || !ws.length)
        return {
          curve: METHODS.chosen.f(pool, s).curve,
          note: "좌석 수 없음 → 채택 모델과 같음",
        };
      const g =
        [
          ws.filter((x) => x.dayType === s.dayType && x.weather === s.weather),
          ws.filter((x) => x.dayType === s.dayType),
          ws,
        ].find((t) => t.length >= MIN_GROUP) ?? ws;
      return {
        curve: Array.from({ length: K }, (_, k) =>
          Math.round(
            pct(
              g.map((x) => x.exc[k] / x.seats!),
              0.5,
            ) * s.seats!,
          ),
        ),
      };
    },
  },
};
const clearMin = (ex: number[]) => {
  const tot = ex.reduce((a, b) => a + b, 0);
  let c = 0;
  for (let k = 0; k < ex.length; k++)
    if ((c += ex[k]) >= 0.9 * tot) return (k + 1) * BIN;
  return K * BIN;
};
const argmax = (a: number[]) => a.reduce((bi, x, i) => (x > a[bi] ? i : bi), 0);

function evaluate(pool: S[], test: S[]) {
  const per: Record<
    string,
    {
      mae: number[];
      clr: number[];
      hit: number[];
      notes: Record<string, number>;
    }
  > = {};
  for (const [m, { f }] of Object.entries(METHODS)) {
    per[m] = { mae: [], clr: [], hit: [], notes: {} };
    for (const s of test) {
      const { curve, note } = f(pool, s);
      per[m].mae.push(
        curve.reduce((a, v, k) => a + Math.abs(v - s.exc[k]), 0) / K,
      );
      per[m].clr.push(Math.abs(clearMin(curve) - clearMin(s.exc)));
      per[m].hit.push(Math.abs(argmax(curve) - argmax(s.exc)) <= 1 ? 1 : 0);
      if (note) per[m].notes[note] = (per[m].notes[note] ?? 0) + 1;
    }
  }
  return per;
}

// 시드 고정 난수(mulberry32)
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
/** 기준 - 채택(MAE·완료시각 오차: 양수면 채택이 나음) / 채택 - 기준(피크 적중률: 양수면 채택이 나음) 의 평균 차이 · 95% CI · 양측 p */
function boot(
  per: ReturnType<typeof evaluate>,
  metric: "mae" | "clr" | "hit",
  base: string,
) {
  const c = per.chosen[metric];
  const b = per[base][metric];
  const d = c.map((x, i) => (metric === "hit" ? x - b[i] : b[i] - x));
  const r = rng(SEED);
  const ms: number[] = [];
  for (let it = 0; it < B; it++) {
    let s = 0;
    for (let j = 0; j < d.length; j++) s += d[Math.floor(r() * d.length)];
    ms.push(s / d.length);
  }
  const le = ms.filter((x) => x <= 0).length / B;
  const ge = ms.filter((x) => x >= 0).length / B;
  return {
    diff: mean(d),
    lo: pct(ms, 0.025),
    hi: pct(ms, 0.975),
    p: Math.min(1, 2 * Math.min(le, ge)),
  };
}
function holm(ps: number[]) {
  const order = ps.map((p, i) => [p, i] as const).sort((a, b) => a[0] - b[0]);
  const adj = new Array(ps.length).fill(0);
  let run = 0;
  order.forEach(([p, i], r) => {
    run = Math.max(run, Math.min(1, (ps.length - r) * p));
    adj[i] = run;
  });
  return adj;
}

const S25 = JSON.parse(
  readFileSync("data/processed/exit-samples.json", "utf8"),
) as { holdoutFrom: string; samples: S[] };
const train = S25.samples.filter((s) => s.set === "train");
const test = S25.samples.filter((s) => s.set === "holdout");
const per = evaluate(train, test);
const r1 = (x: number) => Math.round(x * 10) / 10;
const r3 = (x: number) => Math.round(x * 1000) / 1000;
const bases = ["mean", "prev", "seat"];
const tests: Record<
  string,
  {
    base: string;
    diff: number;
    lo: number;
    hi: number;
    p: number;
    pHolm: number;
  }[]
> = {};
for (const m of ["mae", "clr", "hit"] as const) {
  const rs = bases.map((b) => ({ base: b, ...boot(per, m, b) }));
  const adj = holm(rs.map((x) => x.p));
  tests[m] = rs.map((x, i) => ({ ...x, pHolm: adj[i] }));
}

let ext: { n: number; per?: ReturnType<typeof evaluate>; dates?: string[] } = {
  n: 0,
};
try {
  const S24 = JSON.parse(
    readFileSync("data/processed/exit-samples-2024.json", "utf8"),
  ) as { samples: S[] };
  ext = {
    n: S24.samples.length,
    per: evaluate(S25.samples, S24.samples),
    dates: S24.samples.map((s) => s.date),
  };
} catch {
  /* 2024 표본 없음 */
}

const allClear = S25.samples.map((s) => clearMin(s.exc));
const summary = {
  generatedAt: new Date().toISOString(),
  holdout: {
    from: S25.holdoutFrom,
    events: test.length,
    trainEvents: train.length,
  },
  bootstrap: {
    resamples: B,
    seed: SEED,
    unit: "행사",
    alpha: 0.05,
    correction: "Holm(기준 모델 3개, 지표마다)",
  },
  methods: Object.fromEntries(
    Object.entries(METHODS).map(([k, v]) => [
      k,
      {
        label: v.label,
        mae: r1(mean(per[k].mae)),
        clearErrMin: r1(mean(per[k].clr)),
        peakHitRate: r3(mean(per[k].hit)),
        notes: per[k].notes,
      },
    ]),
  ),
  tests: Object.fromEntries(
    Object.entries(tests).map(([m, rs]) => [
      m,
      rs.map((x) => ({
        ...x,
        diff: r3(x.diff),
        lo: r3(x.lo),
        hi: r3(x.hi),
        p: r3(x.p),
        pHolm: r3(x.pHolm),
      })),
    ]),
  ),
  external2024: ext.per
    ? {
        events: ext.n,
        dates: ext.dates,
        methods: Object.fromEntries(
          Object.keys(METHODS).map((k) => [
            k,
            {
              mae: r1(mean(ext.per![k].mae)),
              clearErrMin: r1(mean(ext.per![k].clr)),
              peakHitRate: r3(mean(ext.per![k].hit)),
              notes: ext.per![k].notes,
            },
          ]),
        ),
      }
    : null,
  descriptive: {
    events2025: S25.samples.length,
    clear90MedianMin: pct(allClear, 0.5),
    clear90Note:
      "종료(출차 급증 시작) 후 초과 출차 누적이 120분 창 합계의 90% 에 이른 시각의 중앙값(창이 120분이라 그 이상은 120)",
  },
};
writeFileSync(
  "data/processed/exit-validation.json",
  JSON.stringify(summary, null, 1) + "\n",
);

const M = summary.methods;
const name = (k: string) =>
  ({
    mean: "기준 a 평균 곡선",
    prev: "기준 b 직전 같은 공연장·요일",
    seat: "기준 c 좌석 수 비례",
  })[k] ?? k;
const sig = (x: { pHolm: number; lo: number; hi: number }) =>
  x.pHolm < 0.05 ? "유의함" : "유의하지 않음";
const mtxt = {
  mae: "10분 출차 MAE 차이(대, 기준−채택)",
  clr: "90% 완료 시각 오차 차이(분, 기준−채택)",
  hit: "피크 구간 적중률 차이(채택−기준)",
};
const md = [
  "# 출차 모델 검증 확장 (기준 모델 3개 · 부트스트랩 · Holm · 외부 검증)",
  "",
  `\`scripts/validate-exit-model.ts\` 출력(${summary.generatedAt}). 홀드아웃 ${S25.holdoutFrom}~ 행사 ${test.length}건은 평가에만 썼다. 모든 방법은 학습 표본 ${train.length}건만 보고 예측한다.`,
  "",
  "## 방법별 성능(2025 홀드아웃)",
  "",
  "| 방법 | 10분 출차 MAE(대) | 90% 출차 완료 시각 오차(분) | 출차 피크 구간 적중률(±10분) | 비고 |",
  "|---|---|---|---|---|",
  ...Object.values(M).map(
    (v) =>
      `| ${v.label} | ${v.mae} | ${v.clearErrMin} | ${Math.round(v.peakHitRate * 100)}% | ${
        Object.entries(v.notes)
          .map(([n, c]) => `${n} ${c}건`)
          .join(", ") || "—"
      } |`,
  ),
  "",
  `## 채택 모델과 기준 모델의 차이 — 행사 단위 부트스트랩 ${B.toLocaleString()}회(시드 ${SEED}), 95% 신뢰구간, Holm 보정(유의수준 0.05)`,
  "",
  ...(["mae", "clr", "hit"] as const).flatMap((m) => [
    `### ${mtxt[m]}`,
    "",
    "| 비교 | 평균 차이 | 95% 신뢰구간 | p(양측) | Holm 보정 p | 판정 |",
    "|---|---|---|---|---|---|",
    ...summary.tests[m].map(
      (x) =>
        `| 채택 vs ${name(x.base)} | ${x.diff} | [${x.lo}, ${x.hi}] | ${x.p} | ${x.pHolm} | ${sig(x)} |`,
    ),
    "",
  ]),
  "## 외부 검증: 2024-07 입출차(공공데이터포털 15138735)",
  "",
  ...(summary.external2024
    ? [
        `같은 감지 방법(\`build-exit-model.ts --input=data/raw/inout.csv --samples-only=…\`)으로 행사일 **${summary.external2024.events}일**을 찾았다(${summary.external2024.dates!.join(", ")}). 2025 표본 전체로 만든 모델을 그대로 적용했다.`,
        "",
        "| 방법 | 10분 출차 MAE(대) | 90% 완료 시각 오차(분) | 피크 적중률 | 비고 |",
        "|---|---|---|---|---|",
        ...Object.entries(summary.external2024.methods).map(
          ([k, v]) =>
            `| ${M[k].label} | ${v.mae} | ${v.clearErrMin} | ${Math.round(v.peakHitRate * 100)}% | ${
              Object.entries(v.notes)
                .map(([n, c]) => `${n} ${c}건`)
                .join(", ") || "—"
            } |`,
        ),
        "",
        `- **행사일이 ${summary.external2024.events}일뿐이라 이 결과로 우열을 말할 수 없다**(부트스트랩도 하지 않음). 2024년 행사의 공연장·좌석 수(KOPIS)·날씨를 붙이지 못해, 규모는 그달 출차 피크 3분위로 정해졌다.`,
      ]
    : ["2024 표본 파일이 없어 하지 못했다."]),
  "",
  "## 참고",
  "",
  `- 2025 행사일 ${S25.samples.length}일, 공연 후 90% 출차(초과 출차 누적 기준)까지 걸린 시간 중앙값 **${summary.descriptive.clear90MedianMin}분** — ${summary.descriptive.clear90Note}.`,
  "- 기준 b 는 학습 표본 안에서 그 행사보다 앞선 가장 최근 행사를 쓴다. 공연장을 모르는 행사가 많아 대부분 '같은 요일'로 대체된다(비고 참고).",
  "- 기준 c 는 좌석 수를 아는 행사(KOPIS)만 좌석 비례이고, 모르면 채택 모델과 같은 값이 된다.",
  "",
];
writeFileSync("docs/exit-curve-validation.md", md.join("\n"));
console.log(
  JSON.stringify(
    {
      methods: summary.methods,
      mae: summary.tests.mae,
      clr: summary.tests.clr,
      hit: summary.tests.hit,
      ext: summary.external2024?.methods,
      clear90: summary.descriptive.clear90MedianMin,
    },
    null,
    1,
  ),
);
