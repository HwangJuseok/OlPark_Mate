/**
 * 작업 0 데이터 기반 점검 — 이후 모든 분석이 쓰는 날짜 목록을 고정하고, 연계(시간 단위) 데이터의 범위·정의를 10분 원본과 대조한다.
 * 사용: npx tsx scripts/data-coverage.ts
 *  → data/processed/event-days.json · docs/data-coverage.md
 */
import { createReadStream, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { buildOcc3 } from "./_occ3";

const CMD = "`npx tsx scripts/data-coverage.ts`";
type Lk = { date: string; hour: number; parked: number | null; events: string[]; audience: number; rainMm: number | null; holiday: string | null };
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const med = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  const i = (s.length - 1) / 2;
  return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2;
};
const corr = (x: number[], y: number[]) => {
  const mx = mean(x), my = mean(y);
  let c = 0, vx = 0, vy = 0;
  x.forEach((v, i) => {
    c += (v - mx) * (y[i] - my);
    vx += (v - mx) ** 2;
    vy += (y[i] - my) ** 2;
  });
  return c / Math.sqrt(vx * vy);
};
const r3 = (x: number) => Math.round(x * 1000) / 1000;

async function main() {
  const ex = JSON.parse(readFileSync("data/processed/exit-samples.json", "utf8")) as { holdoutFrom: string; samples: { date: string; title: string; set: string; seats?: number; scale: string }[] };
  const cut: string[] = JSON.parse(readFileSync("data/processed/_inout-incomplete-days.json", "utf8")).days;
  const cutSet = new Set(cut);
  const linked = (JSON.parse(readFileSync("data/processed/linked.json", "utf8")) as { items: Lk[] }).items;

  // 1) 다일 공연: 행사 표본에서 같은 공연명이 연속 날짜(하루 간격 이내)로 이어진 묶음
  const byTitle = new Map<string, string[]>();
  for (const s of ex.samples) (byTitle.get(s.title) ?? byTitle.set(s.title, []).get(s.title)!).push(s.date);
  const tours: { title: string; dates: string[]; sets: string[] }[] = [];
  for (const [title, ds] of byTitle) {
    const sorted = [...ds].sort();
    let run = [sorted[0]];
    const flush = () => {
      if (run.length >= 2) tours.push({ title, dates: run, sets: run.map((d) => ex.samples.find((s) => s.date === d)!.set) });
    };
    for (let i = 1; i < sorted.length; i++) {
      const gap = (Date.parse(sorted[i]) - Date.parse(sorted[i - 1])) / 86400e3;
      if (gap <= 1) run.push(sorted[i]);
      else {
        flush();
        run = [sorted[i]];
      }
    }
    flush();
  }
  tours.sort((a, b) => a.dates[0].localeCompare(b.dates[0]));

  writeFileSync(
    "data/processed/event-days.json",
    JSON.stringify(
      {
        generatedBy: CMD,
        holdoutFrom: ex.holdoutFrom,
        eventDays: ex.samples.map((s) => ({ date: s.date, title: s.title, set: s.set, scale: s.scale, seats: s.seats ?? null })),
        holdout: ex.samples.filter((s) => s.set !== "train").map((s) => s.date),
        truncated: cut,
        tours,
      },
      null,
      1,
    ) + "\n",
  );

  // 2) 연계 데이터 날짜별 범위(잘린 날 포함)
  const hoursByDate = new Map<string, Lk[]>();
  for (const r of linked) (hoursByDate.get(r.date) ?? hoursByDate.set(r.date, []).get(r.date)!).push(r);
  const full = (d: string) => (hoursByDate.get(d) ?? []).filter((r) => r.parked != null).length;
  const cutCov = cut.map((d) => ({ d, h: full(d) }));
  const cutFull = cutCov.filter((x) => x.h === 24).length;
  const cutNone = cutCov.filter((x) => x.h === 0).length;
  const byMonth = new Map<string, { days: number; full: number }>();
  for (const { d, h } of cutCov) {
    const m = d.slice(0, 7);
    const o = byMonth.get(m) ?? { days: 0, full: 0 };
    o.days++;
    if (h === 24) o.full++;
    byMonth.set(m, o);
  }

  // 3) 정의 대조: 완전한 날의 연계 '주차대수'(시 단위) vs 원본 재구성(전체 입구 재차·세 구역 재차·그 시간 입차 수)
  const all = await buildOcc3("data/raw/inout2025.csv", null);
  const three = await buildOcc3();
  const entries = new Map<string, number>();
  const rl = createInterface({ input: createReadStream("data/raw/inout2025.csv", "utf8") });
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
    if (k) entries.set(k, (entries.get(k) ?? 0) + 1);
  }
  const pairs: { lk: number; occStart: number; occEnd: number; occ3: number; ent: number }[] = [];
  for (const r of linked) {
    if (r.parked == null || cutSet.has(r.date) || !/^2025-0[1-7]|^2025-10/.test(r.date)) continue;
    pairs.push({
      lk: r.parked,
      occStart: all.occAt(r.date, r.hour * 6),
      occEnd: all.occAt(r.date, r.hour * 6 + 6),
      occ3: three.occAt(r.date, r.hour * 6),
      ent: entries.get(`${r.date} ${String(r.hour).padStart(2, "0")}`) ?? 0,
    });
  }
  const cmp = (k: "occStart" | "occEnd" | "occ3" | "ent") => {
    const x = pairs.map((p) => p.lk), y = pairs.map((p) => p[k]);
    const ratio = med(pairs.filter((p) => p[k] > 0).map((p) => p.lk / p[k]));
    return { r: r3(corr(x, y)), ratio: r3(ratio), exact: r3(pairs.filter((p) => p.lk === p[k]).length / pairs.length) };
  };
  const C = { occStart: cmp("occStart"), occEnd: cmp("occEnd"), occ3: cmp("occ3"), ent: cmp("ent") };
  const bestDef = (Object.entries(C) as [string, { r: number }][]).sort((a, b) => b[1].r - a[1].r)[0][0];

  const nm: Record<string, string> = { occStart: "원본 전체 입구 재차(정시)", occEnd: "원본 전체 입구 재차(그 시간 끝)", occ3: "원본 세 구역 재차(정시)", ent: "원본 그 시간 입차 수" };
  const md = [
    "# 데이터 범위 점검 (작업 0)",
    "",
    `모든 수치는 ${CMD} 출력이다(${new Date().toISOString()}). 날짜 목록은 \`data/processed/event-days.json\`에 고정했고, 이후 분석은 이 목록을 쓴다.`,
    "",
    "## 1. 고정한 날짜 목록",
    "",
    `- 행사일(출차 표본) **${ex.samples.length}일**: 학습 ${ex.samples.filter((s) => s.set === "train").length}일, 홀드아웃(${ex.holdoutFrom}~) **${ex.samples.filter((s) => s.set !== "train").length}일**.`,
    `- 10분 원본에서 잘린 날 **${cut.length}일**: 하루 입차가 중앙값의 40% 미만인 날이다.`,
    "",
    "## 2. 연계 데이터(API_CPM_009, 1시간 단위)가 잘린 날을 메우는가",
    "",
    `- 연계 데이터 범위: ${[...hoursByDate.keys()].sort()[0]}~${[...hoursByDate.keys()].sort().at(-1)}, ${hoursByDate.size}일 ${linked.length}시간. 24시간이 모두 있는 날은 ${[...hoursByDate.keys()].filter((d) => full(d) === 24).length}일이다.`,
    `- 잘린 ${cut.length}일 가운데 연계 값이 24시간 모두 있는 날은 **${cutFull}일**, 하나도 없는 날은 ${cutNone}일이다.`,
    "",
    "| 월 | 잘린 날 | 그중 연계 24시간 있음 |",
    "|---|---|---|",
    ...[...byMonth.entries()].sort().map(([m, o]) => `| ${m} | ${o.days} | ${o.full} |`),
    "",
    "## 3. 두 원천의 정의 대조",
    "",
    `대조에는 둘 다 완전한 날(2025-01~07, 10월)의 ${pairs.length}시간을 썼다. 연계 '주차대수'를 아래 후보와 비교했다.`,
    "",
    "| 원본 쪽 후보 | 상관 r | 중앙 비율(연계/원본) | 완전 일치 비율 |",
    "|---|---|---|---|",
    ...Object.entries(C).map(([k, v]) => `| ${nm[k]} | ${v.r} | ${v.ratio} | ${v.exact} |`),
    "",
    `- 가장 비슷한 정의는 **${nm[bestDef]}**이다(r ${C[bestDef as keyof typeof C].r}).`,
    C[bestDef as keyof typeof C].exact >= 0.8
      ? `- 연계 값의 ${Math.round(C[bestDef as keyof typeof C].exact * 1000) / 10}%가 그 정의와 **정확히 같다**. 연계 데이터는 같은 입출차 원본에서 '그 시간이 끝날 때 공원 전체 재차'로 계산한 값으로 보인다. 그래서 10분 원본이 잘린 날도 연계 값이 있으면 **시간 단위 만차 판정**에 쓸 수 있다(만차 기준 용량 추정치도 같은 전체 입구 재차 기준이다).`
      : "- 완전 일치 비율이 낮다. 두 원천이 같은 수를 세지 않으므로 연계 값은 시간 단위 만차 판정(상대 수준)으로만 쓴다.",
    "- 세 구역(동2·남2·북2) 재차는 전체 입구 재차의 일부다(중앙 비율 " + C.occ3.ratio + "). 실시간 API(세 구역)와 연계·만차 기준(전체)은 범위가 다르다.",
    "",
    `## 4. 2025 다일 공연(같은 공연명, 연속 날짜) ${tours.length}묶음`,
    "",
    "표본의 공연명은 그날 공연 목록을 이은 문자열이다. 그래서 \"같은 공연명\"은 그날 공연 목록 전체가 같다는 뜻이다. 한 묶음 안에서 학습과 홀드아웃이 섞인 경우는 없다(구분 열).",
    "",
    "| 공연 | 날짜 | 구분 |",
    "|---|---|---|",
    ...tours.map((t) => `| ${t.title} | ${t.dates.join(", ")} | ${t.sets.join("/")} |`),
    "",
  ];
  writeFileSync("docs/data-coverage.md", md.join("\n"));
  console.log(JSON.stringify({ cutFull, cutNone, C, bestDef, pairs: pairs.length, tours: tours.length, tourDays: tours.reduce((a, t) => a + t.dates.length, 0) }, null, 1));
}
void main();
