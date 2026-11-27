/**
 * 연계 데이터 정규화 + 검증 — data/raw/linked.jsonl → data/processed/linked.json, data/processed/_quality-linked.json
 *
 * 실제 응답(XML)에서 확인한 형식
 *   DESCRIPTION: "주차대수:331,방문객:1655, 기온:-5.2, 풍향:2.5, 강수량:0.0, 습도:77,휴일:구정 연휴"
 *   TITLE      : "공연명:<공연1>\n, <공연2>\n,공연관람객수:5152"   (공연명 안에 쉼표·줄바꿈 존재)
 *   ISSUED_DATE: "2025-01-29 13:00:00" → 시간 단위 타임스탬프
 * 파싱: '알려진 키 + 콜론'이 나오는 위치에서만 자른다 → 공연명 안의 쉼표는 값으로 보존. 빈 값은 null.
 * 사용: npx tsx scripts/process-linked.ts
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { DATASET_MAP } from "../lib/data/registry";
import type { LinkedRow } from "../lib/data/types";

const KEYS = ["주차대수", "방문객", "기온", "풍향", "강수량", "습도", "휴일", "공연명", "공연관람객수"] as const;
type Key = (typeof KEYS)[number];

export function parseKV(s: string): Partial<Record<Key, string | null>> {
  const re = new RegExp(`(?:^|,)\\s*(${KEYS.join("|")})\\s*:`, "g");
  const hits: { key: Key; start: number; valueStart: number }[] = [];
  for (let m; (m = re.exec(s)); ) hits.push({ key: m[1] as Key, start: m.index, valueStart: m.index + m[0].length });
  const out: Partial<Record<Key, string | null>> = {};
  hits.forEach((h, i) => {
    const end = i + 1 < hits.length ? hits[i + 1].start : s.length;
    const v = s.slice(h.valueStart, end).replace(/[\s,]+$/, "").trim();
    out[h.key] = v === "" ? null : v;
  });
  return out;
}

const num = (v?: string | null) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v));


function main() {
  const raw = readFileSync("data/raw/linked.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l) as Record<string, string | null>);
  const rows: LinkedRow[] = [];
  let badDate = 0;
  for (const r of raw) {
    const m = (r.ISSUED_DATE ?? "").match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2})/);
    if (!m) {
      badDate++;
      continue;
    }
    const d = parseKV(r.DESCRIPTION ?? "");
    const t = parseKV(r.TITLE ?? "");
    const ev = (t["공연명"] ?? d["공연명"] ?? "")
      .split(/\n\s*,?/)
      .map((x) => x.replace(/^\s*,\s*/, "").trim())
      .filter(Boolean);
    rows.push({
      localId: Number(r.LOCAL_ID) || undefined,
      ts: `${m[1]}T${m[2]}:00`,
      date: m[1],
      hour: Number(m[2]),
      parked: num(d["주차대수"]),
      visitors: num(d["방문객"]),
      tempC: num(d["기온"]),
      windRaw: num(d["풍향"]),
      rainMm: num(d["강수량"]),
      humidity: num(d["습도"]),
      holiday: d["휴일"] ?? null,
      events: [...new Set(ev)],
      audience: num(t["공연관람객수"] ?? d["공연관람객수"]),
    });
  }
  rows.sort((a, b) => a.ts.localeCompare(b.ts));
  const dupTs = rows.length - new Set(rows.map((r) => r.ts)).size;

  /* ── 검증 1: 방문객 = 주차대수 × 3 ? ── */
  const both = rows.filter((r) => r.parked && r.visitors !== null);
  const ratioCount: Record<string, number> = {};
  both.forEach((r) => {
    const k = Number.isInteger(r.visitors! / r.parked!) ? `×${r.visitors! / r.parked!}` : "non-integer";
    ratioCount[k] = (ratioCount[k] ?? 0) + 1;
  });
  const exact3 = ratioCount["×3"] ?? 0;
  const integerShare = both.filter((r) => Number.isInteger(r.visitors! / r.parked!)).length / Math.max(1, both.length);
  // 배수가 무엇으로 결정되는지: 주말·공휴일 여부별 배수 분포
  const byDayKind: Record<string, Record<string, number>> = {};
  both.forEach((r) => {
    const wd = new Date(`${r.date}T00:00:00Z`).getUTCDay();
    const kind = r.holiday ? "휴일표기" : wd === 0 || wd === 6 ? "주말" : "평일";
    const k = Number.isInteger(r.visitors! / r.parked!) ? `×${r.visitors! / r.parked!}` : "non-integer";
    (byDayKind[kind] ??= {})[k] = (byDayKind[kind][k] ?? 0) + 1;
  });
  const visitorsEstimated = integerShare > 0.95;

  /* ── 검증 2: 주차대수 비정상 순차 증가 ── */
  const byDate = new Map<string, LinkedRow[]>();
  rows.forEach((r) => (byDate.get(r.date) ?? byDate.set(r.date, []).get(r.date)!).push(r));
  let constantDays = 0; // 하루 종일 같은 값
  let monotoneDays = 0; // 하루 동안 줄지 않고 계속 증가(누적값 의심)
  let plus1Runs = 0; // 시간마다 정확히 +1 씩 증가하는 구간(5시간 이상)
  const examples: string[] = [];
  for (const [date, rs] of byDate) {
    const v = rs.map((r) => r.parked).filter((x): x is number => x !== null);
    if (v.length >= 6 && new Set(v).size === 1) constantDays++;
    if (v.length >= 12 && v.every((x, i) => i === 0 || x >= v[i - 1]) && v.at(-1)! > v[0]) {
      monotoneDays++;
      if (examples.length < 3) examples.push(`${date}: ${v.slice(0, 6).join("→")}…${v.at(-1)}`);
    }
    let run = 1;
    for (let i = 1; i < v.length; i++) {
      run = v[i] - v[i - 1] === 1 ? run + 1 : 1;
      if (run === 5) plus1Runs++;
    }
  }
  // 전체 시계열에서 연속 증가 최장 길이
  let longest = 1;
  let cur = 1;
  for (let i = 1; i < rows.length; i++) {
    cur = rows[i].parked !== null && rows[i - 1].parked !== null && rows[i].parked! > rows[i - 1].parked! ? cur + 1 : 1;
    longest = Math.max(longest, cur);
  }
  const distinctPerDay = [...byDate.values()].map((rs) => new Set(rs.map((r) => r.parked)).size);
  const medianDistinct = [...distinctPerDay].sort((a, b) => a - b)[Math.floor(distinctPerDay.length / 2)];

  // 2-b) LOCAL_ID 순서 전체에서 '정확히 ±1' 씩 변하는 연속 구간 (같은 날 안만 보면 놓침 — 2026-11-27 재검증)
  const byId = rows.filter((r) => r.localId !== undefined && r.parked !== null).sort((a, b) => a.localId! - b.localId!);
  const runs: LinkedRow[][] = [];
  let run: LinkedRow[] = [byId[0]];
  for (let i = 1; i < byId.length; i++) {
    const ok = byId[i].localId === byId[i - 1].localId! + 1 && Math.abs(byId[i].parked! - byId[i - 1].parked!) === 1;
    if (ok) run.push(byId[i]);
    else {
      if (run.length >= 5) runs.push(run);
      run = [byId[i]];
    }
  }
  if (run.length >= 5) runs.push(run);
  // 의심 판정: 여러 날에 걸치거나, 낮(10~17시) 값이 300대 미만인 구간 (밤사이 한두 대씩 줄어드는 자연 변화는 제외)
  const suspectRuns = runs.filter((r) => r[0].date !== r.at(-1)!.date || r.some((x) => x.hour >= 10 && x.hour <= 17 && (x.parked ?? 0) < 300));
  suspectRuns.flat().forEach((r) => (r.suspect = true));
  // 입출차 원본이 잘린 날(build-exit-model 이 기록) — 연계 '주차대수'가 그 원본에서 계산된 값이라(정확 일치 100%) 같은 날은 모두 의심
  const incomplete = existsSync("data/processed/_inout-incomplete-days.json") ? new Set<string>(JSON.parse(readFileSync("data/processed/_inout-incomplete-days.json", "utf8")).days) : new Set<string>();
  let truncatedRows = 0;
  for (const r of rows) if (incomplete.has(r.date)) {
    if (!r.suspect) truncatedRows++;
    r.suspect = true;
  }
  const idSeq = {
    runsTotal: runs.length,
    recordsInRuns: runs.reduce((a, r) => a + r.length, 0),
    suspectRuns: suspectRuns.length,
    suspectRecords: suspectRuns.reduce((a, r) => a + r.length, 0),
    truncatedSourceDays: incomplete.size,
    truncatedSourceRows: truncatedRows,
    detail: runs.map((r) => ({ ids: `${r[0].localId}-${r.at(-1)!.localId}`, from: r[0].ts, to: r.at(-1)!.ts, values: `${r[0].parked}→${r.at(-1)!.parked}`, n: r.length, suspect: suspectRuns.includes(r) })),
  };
  // 월별 낮(10~17시) 중앙값 — 급락 구간 확인용
  const monthDay: Record<string, number> = {};
  const byM: Record<string, number[]> = {};
  rows.filter((r) => r.hour >= 10 && r.hour <= 17 && r.parked !== null).forEach((r) => (byM[r.date.slice(0, 7)] ??= []).push(r.parked!));
  for (const [mo, v] of Object.entries(byM)) monthDay[mo] = [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];

  /* ── 검증 3: 날짜별 누락 시간대 ── */
  const first = rows[0].date;
  const last = rows.at(-1)!.date;
  const missingByDate: { date: string; hours: number }[] = [];
  let fullyMissing = 0;
  for (let t = Date.parse(`${first}T00:00:00Z`); t <= Date.parse(`${last}T00:00:00Z`); t += 86400000) {
    const d = new Date(t).toISOString().slice(0, 10);
    const n = new Set((byDate.get(d) ?? []).map((r) => r.hour)).size;
    if (n === 0) fullyMissing++;
    if (n < 24) missingByDate.push({ date: d, hours: 24 - n });
  }
  const totalDays = Math.round((Date.parse(last) - Date.parse(first)) / 86400000) + 1;
  const missingHours = missingByDate.reduce((s, x) => s + x.hours, 0);
  const byMonth: Record<string, number> = {};
  missingByDate.forEach((x) => (byMonth[x.date.slice(0, 7)] = (byMonth[x.date.slice(0, 7)] ?? 0) + x.hours));

  const quality = {
    generatedAt: new Date().toISOString(),
    records: raw.length,
    parsed: rows.length,
    badDate,
    duplicateTimestamps: dupTs,
    range: { first, last, days: totalDays },
    check1_visitorsRatio: { pairs: both.length, exactlyTimes3: exact3, ratioDistribution: ratioCount, byDayKind, integerShare: Math.round(integerShare * 1000) / 10, visitorsEstimated },
    check2_parkedSequence: { byLocalId: idSeq, daytimeMedianByMonth: monthDay, constantDays, monotoneIncreasingDays: monotoneDays, plusOneRunsOf5h: plus1Runs, longestIncreasingRunHours: longest, medianDistinctValuesPerDay: medianDistinct, examples },
    check3_missingHours: { expectedHours: totalDays * 24, present: new Set(rows.map((r) => r.ts)).size, missingHours, fullyMissingDays: fullyMissing, daysWithGaps: missingByDate.length, byMonth, worst: [...missingByDate].sort((a, b) => b.hours - a.hours).slice(0, 10) },
    other: {
      eventHours: rows.filter((r) => r.events.length).length,
      eventDays: new Set(rows.filter((r) => r.events.length).map((r) => r.date)).size,
      audienceWithoutEvent: rows.filter((r) => !r.events.length && (r.audience ?? 0) > 0).length,
      rainHours: rows.filter((r) => (r.rainMm ?? 0) > 0).length,
      rainNull: rows.filter((r) => r.rainMm === null).length,
      windRawRange: [Math.min(...rows.map((r) => r.windRaw ?? 99)), Math.max(...rows.map((r) => r.windRaw ?? -99))],
    },
  };
  const info = DATASET_MAP.linked;
  writeFileSync(
    "data/processed/linked.json",
    JSON.stringify({
      source: { key: "linked", dataset: info.nameKo, provider: info.provider, url: info.url, mode: "file" },
      fetchedAt: new Date().toISOString(),
      note: visitorsEstimated ? "방문객 값은 주차대수×계수로 산출된 추정치로 판단됨 — 화면·모델에서 사용하지 않음(추정치 표시)" : undefined,
      visitorsEstimated,
      items: rows,
    })
  );
  writeFileSync("data/processed/_quality-linked.json", JSON.stringify(quality, null, 2));
  console.log(JSON.stringify(quality, null, 1).slice(0, 3000));
}
if (require.main === module) main();
