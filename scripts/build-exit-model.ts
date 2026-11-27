/**
 * 출차 예측 모델 빌드 (SPEC 4장) — 설명 가능한 통계 모델.
 *
 * 입력 우선순위
 *   1) data/raw/inout.csv   : 입차일시, 출차일시, 입차일, 주차구역 (data.go.kr 15159093 설명의 구성 항목)
 *   2) data/raw/inout.jsonl : scripts/fetch-kcisa.ts 로 받은 API 원문 (DESCRIPTION/SUB_DESCRIPTION 에서 일시 2개 추출)
 *   3) 둘 다 없으면 --synthetic : 시연용 합성 데이터 (연 약 240만 건 규모로 보정, basis="synthetic" 로 명시)
 * 공연 일정: data/processed/eventsEn.json (실데이터, 2025년분) + data/processed/events.json(있으면)
 *
 * 출력: data/processed/exit-model.json, data/processed|fixtures/inout.json(일별 요약), docs/model-results.md
 * 사용: npx tsx scripts/build-exit-model.ts
 */
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import type { EventItem, LinkedRow } from "../lib/data/types";
import { VENUE_MAP, inferVenue } from "../lib/data/venues";
import type { DayKind, ExitCurve, ExitModel, PostEvent, Scale, Weather } from "../lib/model/types";
import { dayType } from "../lib/time";

const BIN = 10;
const BINS = 144; // 하루 10분 x 144
const K = 12; // 종료 후 0~120분
const YEAR = "2025"; // 합성 데이터 생성 연도
/** 학습 기간 — 실데이터를 읽으면 데이터의 첫날~마지막날로 바뀐다 */
const PERIOD = { from: `${YEAR}-01-01`, to: `${YEAR}-12-31` };
const inPeriod = (d: string) => d >= PERIOD.from && d <= PERIOD.to;
/** 원본이 잘려 기록이 일부만 있는 날(D-026) — 학습·검증·동시주차 계산에서 뺀다 */
let incompleteDays: string[] = [];

/* ───────── 가정값 (docs/model.md 에 그대로 게시) ───────── */
const A: { startWeekday: string; startWeekend: string; runtimeMin: number; demandTauMin: number; surgeShare: number; holdoutFrom: string; minGroup: number } = {
  startWeekday: "19:30",
  startWeekend: "17:00",
  runtimeMin: 150, // 공연 시작~종료 평균 러닝타임(가정, 인터미션 포함 콘서트 기준)
  demandTauMin: 15, // 종료 후 출차 '희망' 시각의 지수분포 시간상수(가정)
  surgeShare: 0.35, // 출차 급증 판정: 최대 초과출차의 35% 를 처음 넘는 구간 = 종료 시각
  holdoutFrom: `${YEAR}-10-01`, // 실데이터면 기간의 마지막 25% 로 재설정
  minGroup: 3,
};

/* ───────── 일별 집계 구조 ───────── */
interface Day {
  entries: Float64Array;
  exits: Float64Array;
  missingExit: number;
  records: number;
}
const days = new Map<string, Day>();
const getDay = (d: string) => {
  let x = days.get(d);
  if (!x) days.set(d, (x = { entries: new Float64Array(BINS), exits: new Float64Array(BINS), missingExit: 0, records: 0 }));
  return x;
};
const parseDT = (s?: string): { date: string; bin: number } | null => {
  if (!s) return null;
  const m = s.match(/(\d{4})[-./]?(\d{2})[-./]?(\d{2})[ T]?(\d{2}):?(\d{2})/);
  if (!m) return null;
  return { date: `${m[1]}-${m[2]}-${m[3]}`, bin: Math.min(BINS - 1, Math.floor((+m[4] * 60 + +m[5]) / BIN)) };
};
function addRecord(entry?: string, exit?: string) {
  const e = parseDT(entry);
  if (!e) return;
  const d = getDay(e.date);
  d.records++;
  d.entries[e.bin]++;
  const x = parseDT(exit);
  if (!x) {
    d.missingExit++; // 장기주차: 출차일시 누락 → 제외 (SPEC 4장)
    return;
  }
  getDay(x.date).exits[x.bin]++;
}

/* ───────── 행사 일정 ───────── */
/** 행사일 1건 (같은 날 여러 공연은 합쳐 1건) */
interface DayEvent extends Partial<EventItem> {
  title: string;
  scale: Scale;
  audience?: number;
  /** 연계 데이터에서 공연명이 붙은 마지막 시각+1h (분) — 종료시각 보조 추정 */
  windowEndMin?: number;
}
const loadEvents = (p: string): EventItem[] => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")).items : []);
const eventsByDay = new Map<string, DayEvent[]>();
let eventSource = "";
/** 관람객 수 → 규모 (가정: 1만 명 이상 대규모, 3천 명 이상 중규모) */
const scaleFromAudience = (n: number): Scale => (n >= 10000 ? "large" : n >= 3000 ? "medium" : "small");
const linkedRows: LinkedRow[] = existsSync("data/processed/linked.json") ? JSON.parse(readFileSync("data/processed/linked.json", "utf8")).items : [];
if (linkedRows.length) {
  // 연계 데이터(실데이터)는 '공연명·관람객수·공연 시간대·강수' 결합용으로만 사용 (주차대수·방문객 추정치는 사용 안 함)
  eventSource = "연계 데이터(공연명·공연관람객수·공연 시간대, 2025 실데이터)";
  const byDate = new Map<string, LinkedRow[]>();
  linkedRows.filter((r) => r.events.length).forEach((r) => (byDate.get(r.date) ?? byDate.set(r.date, []).get(r.date)!).push(r));
  for (const [date, rs] of byDate) {
    const audience = Math.max(...rs.map((r) => r.audience ?? 0));
    const titles = [...new Set(rs.flatMap((r) => r.events))];
    const v = titles.map((t) => inferVenue(t)).find(Boolean);
    eventsByDay.set(date, [{ title: titles.join(" / "), scale: scaleFromAudience(audience), audience, venue: v?.id, windowEndMin: (Math.max(...rs.map((r) => r.hour)) + 1) * 60 }]);
  }
} else {
  eventSource = "영문 공연정보(공연일자) — 연계 데이터 없음";
  for (const e of [...loadEvents("data/processed/eventsEn.json"), ...loadEvents("data/processed/events.json")].filter((e) => inPeriod(e.startDate))) {
    const sc: Scale = e.venue && VENUE_MAP[e.venue] ? VENUE_MAP[e.venue].scale : "medium"; // 장소 미상 → 중규모(가정)
    const arr = eventsByDay.get(e.startDate) ?? [];
    if (!arr.some((x) => x.title.toLowerCase().slice(0, 15) === e.title.toLowerCase().slice(0, 15))) arr.push({ ...e, scale: sc });
    eventsByDay.set(e.startDate, arr);
  }
}
const events = [...eventsByDay.values()].flat();
const scaleOf = (e: DayEvent): Scale => e.scale;
const SCALE_RANK: Record<Scale, number> = { small: 0, medium: 1, large: 2 };

/* ───────── 날씨(일별 비 여부) ───────── */
const rainDays = new Set<string>();
{
  const sum = new Map<string, number>();
  linkedRows.forEach((r) => sum.set(r.date, (sum.get(r.date) ?? 0) + (r.rainMm ?? 0)));
  for (const [d, mm] of sum) if (mm >= 1) rainDays.add(d);
}

/* ───────── 1) 실데이터 로드 ───────── */
let basis: ExitModel["basis"] = "real";
let sourceDesc = "";
async function loadReal(): Promise<boolean> {
  // 1순위 2025 전체구역(240만 건, KCISA) → 2순위 2024-07(21만 건, data.go.kr)
  const csv = existsSync("data/raw/inout2025._done") ? "data/raw/inout2025.csv" : existsSync("data/raw/inout.csv") ? "data/raw/inout.csv" : null;
  if (csv) {
    const rl = createInterface({ input: createReadStream(csv, "utf8") });
    let header: string[] | null = null;
    for await (const line of rl) {
      const cols = line.split(",").map((c) => c.replace(/^"|"$/g, "").trim());
      if (!header) {
        header = cols;
        for (const need of ["입차일시", "출차일시"]) if (!header.includes(need)) throw new Error(`inout.csv 헤더에 ${need} 없음: ${header.join(",")}`);
        continue;
      }
      addRecord(cols[header.indexOf("입차일시")], cols[header.indexOf("출차일시")]);
    }
    sourceDesc = `${csv} (입차일시·출차일시)`;
    return true;
  }
  if (existsSync("data/raw/inout.jsonl")) {
    const rl = createInterface({ input: createReadStream("data/raw/inout.jsonl", "utf8") });
    let unparsed = 0;
    for await (const line of rl) {
      const r = JSON.parse(line) as Record<string, string>;
      const blob = `${r.DESCRIPTION ?? ""} ${r.SUB_DESCRIPTION ?? ""}`;
      const dts = blob.match(/\d{4}[-./]?\d{2}[-./]?\d{2}[ T]?\d{2}:?\d{2}(:?\d{2})?/g) ?? [];
      if (!dts.length) unparsed++;
      addRecord(dts[0], dts[1]);
    }
    if (unparsed) console.warn(`⚠ inout.jsonl: 일시 추출 실패 ${unparsed}건 — DESCRIPTION 형식 확인 필요`);
    sourceDesc = "data/raw/inout.jsonl (KCISA API_CPM_008)";
    if (existsSync("data/raw/linked.jsonl")) {
      // 연계 데이터에서 강수 정보 추출 시도 (필드 형식 미확인 → '강수' 숫자 > 0 이면 비)
      for (const line of readFileSync("data/raw/linked.jsonl", "utf8").split("\n").filter(Boolean)) {
        const r = JSON.parse(line) as Record<string, string>;
        const m = (r.DESCRIPTION ?? "").match(/강수[^\d]{0,6}([\d.]+)/);
        const d = parseDT(r.ISSUED_DATE ?? r.DESCRIPTION)?.date;
        if (m && d && Number(m[1]) > 0) rainDays.add(d);
      }
    }
    return true;
  }
  return false;
}

/* ───────── 3) 합성 데이터 (실데이터 없을 때만) ───────── */
function synthesize() {
  basis = "synthetic";
  sourceDesc = "합성(synthetic) 입출차 — 2025년 365일, 연 약 240만 건 규모로 보정 (입출차 원본은 KCISA_KEY_INOUT 필요)";
  let seed = 2025;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const EV_CAP = 35; // 합성용: 행사 차량 출구 처리용량(대/분) — 가정
  const carry = new Float64Array(24 * 60 + 600); // 자정 이후 출차 → 다음날로 이월
  const hourW = (dt: DayKind) => {
    const w = new Array(24).fill(0);
    for (let h = 6; h <= 22; h++) w[h] = dt === "weekend" ? Math.exp(-((h - 13.5) ** 2) / 18) : Math.exp(-((h - 12) ** 2) / 14) + 0.25 * Math.exp(-((h - 18.5) ** 2) / 4);
    const s = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / s);
  };
  for (let t = Date.UTC(2025, 0, 1); t < Date.UTC(2026, 0, 1); t += 86400000) {
    const date = new Date(t).toISOString().slice(0, 10);
    const dt = dayType(date);
    const month = +date.slice(5, 7);
    const rainy = linkedRows.length ? rainDays.has(date) : rnd() < (month === 7 ? 0.45 : month >= 6 && month <= 8 ? 0.3 : 0.12);
    if (rainy) rainDays.add(date);
    const season = [0.7, 0.75, 0.9, 1.15, 1.3, 1.15, 0.95, 0.95, 1.1, 1.3, 1.05, 0.8][month - 1];
    const base = (dt === "weekend" ? 8300 : 5600) * season * (rainy ? 0.75 : 1);
    const w = hourW(dt);
    const day = getDay(date);
    const exitPerMin = new Float64Array(24 * 60 + 600);
    exitPerMin.set(carry.subarray(0, 600));
    carry.fill(0);
    for (let h = 0; h < 24; h++) {
      const n = Math.round(base * w[h]);
      for (let i = 0; i < n; i++) {
        const em = h * 60 + Math.floor(rnd() * 60);
        day.records++;
        day.entries[Math.floor(em / BIN)]++;
        if (rnd() < 0.008) {
          day.missingExit++;
          continue;
        }
        const dwell = Math.max(15, Math.exp(Math.log(110) + 0.55 * gauss()));
        const xm = Math.min(24 * 60 + 599, Math.round(em + dwell));
        exitPerMin[xm]++;
      }
    }
    // 행사 차량: 시작 전 도착, 종료 후 출차 희망 → 출구 용량(SYN_CAP - 배경 출차) 로 FIFO 처리
    // 영문 공연정보의 '공연일자'는 게시일로 보이는 사례가 있어(하루 최대 15건) 날짜별로 1개 행사일로 합친다 (docs/data-feedback.md)
    const todays = eventsByDay.get(date) ?? [];
    for (const ev of todays.length ? [todays.reduce((x, y) => (SCALE_RANK[scaleOf(y)] > SCALE_RANK[scaleOf(x)] ? y : x))] : []) {
      const sc = scaleOf(ev);
      // 차량 수: 관람객 수가 있으면 관람객×0.22(가정: 승용차 이용·동승 반영), 없으면 규모별 가정값
      const N = Math.round((ev.audience ? ev.audience * 0.22 : { large: 2600, medium: 1300, small: 450 }[sc]) * (rainy ? 1.15 : 1) * (0.85 + rnd() * 0.3));
      const end = ev.windowEndMin ?? (dt === "weekend" ? 17 * 60 : 19 * 60 + 30) + A.runtimeMin;
      const start = end - A.runtimeMin + Math.round(gauss() * 10);
      const want: number[] = [];
      for (let i = 0; i < N; i++) {
        const em = start - 150 + Math.floor(Math.sqrt(rnd()) * 160);
        day.records++;
        day.entries[Math.max(0, Math.floor(em / BIN))]++;
        want.push(rnd() < 0.05 ? end - Math.floor(rnd() * 30) : end + Math.floor(-Math.log(rnd() + 1e-12) * 14));
      }
      want.sort((a, b) => a - b);
      let qi = 0;
      for (let m = end - 30; m < 24 * 60 + 600 && qi < want.length; m++) {
        let cap = EV_CAP;
        while (cap-- > 0 && qi < want.length && want[qi] <= m) {
          exitPerMin[m]++;
          qi++;
        }
      }
    }
    for (let m = 0; m < 24 * 60; m++) day.exits[Math.floor(m / BIN)] += exitPerMin[m];
    for (let m = 24 * 60; m < 24 * 60 + 600; m++) carry[m - 24 * 60] = exitPerMin[m];
  }
}

/* ───────── 실데이터: 공연일 감지 ───────── */
/**
 * 실데이터 기간에 맞는 공연 일정이 부족하므로(영문 공연정보 6건, 공연일자는 게시일 의심) 저녁 출차 급증으로 공연일을 감지한다.
 *  기준선 = 같은 요일유형·10분 구간 출차의 중앙값 / 17:00~23:50 초과출차 최대가 60대 이상이고 기준선의 2배 이상이면 공연일
 *  공연명: 같은 날짜의 영문 공연정보·연계 데이터가 있으면 붙이고, 없으면 "공연명 미상(출차 급증 감지)"
 *  규모: 관람객 수 > 공연장 > 초과출차 피크의 3분위(상위 1/3 대규모, 가정)
 */
function detectEventDays() {
  const ds = [...days.entries()].filter(([d]) => inPeriod(d));
  const med = (a: number[]) => {
    const x = [...a].sort((p, q) => p - q);
    return x.length ? x[Math.floor(x.length / 2)] : 0;
  };
  const base: Record<DayKind, number[]> = { weekday: [], weekend: [] };
  for (const dt of ["weekday", "weekend"] as DayKind[]) for (let b = 0; b < BINS; b++) base[dt][b] = med(ds.filter(([d]) => dayType(d) === dt).map(([, x]) => x.exits[b]));
  const known = new Map<string, DayEvent[]>(eventsByDay);
  // 기간 내 영문 공연정보·공연정보도 공연명 후보로 합친다 (연계 데이터와 기간이 다를 수 있음)
  for (const e of [...loadEvents("data/processed/eventsEn.json"), ...loadEvents("data/processed/events.json")].filter((x) => inPeriod(x.startDate))) {
    const sc: Scale = e.venue && VENUE_MAP[e.venue] ? VENUE_MAP[e.venue].scale : "medium";
    const arr = known.get(e.startDate) ?? [];
    if (!arr.some((x) => x.title === e.title)) arr.push({ ...e, scale: sc });
    known.set(e.startDate, arr);
  }
  eventsByDay.clear();
  const found: { date: string; peak: number }[] = [];
  const from = binOf("17:00");
  for (const [date, d] of ds) {
    const bl = base[dayType(date)];
    let peak = 0;
    for (let b = from; b < BINS - 2; b++) if (d.exits[b] - bl[b] > peak && d.exits[b] >= 2 * Math.max(1, bl[b])) peak = d.exits[b] - bl[b];
    if (peak >= 60) found.push({ date, peak });
  }
  const peaks = found.map((f) => f.peak).sort((a, b) => a - b);
  const t1 = peaks[Math.floor(peaks.length / 3)] ?? 0;
  const t2 = peaks[Math.floor((peaks.length * 2) / 3)] ?? 0;
  for (const f of found) {
    const ks = known.get(f.date) ?? [];
    const k = ks.length ? { ...ks[0], title: ks.map((x) => x.title).join(" / ") } : undefined;
    const scale: Scale = k?.audience ? k.scale : k?.venue && VENUE_MAP[k.venue] ? VENUE_MAP[k.venue].scale : f.peak >= t2 ? "large" : f.peak >= t1 ? "medium" : "small";
    eventsByDay.set(f.date, [{ ...(k ?? {}), title: k?.title ?? "공연명 미상(출차 급증 감지)", scale }]);
  }
  eventSource = `실데이터 저녁 출차 급증으로 감지(${found.length}일, 공연명 매칭 ${found.filter((f) => known.has(f.date)).length}일) + 영문 공연정보·연계 데이터`;
}

/* ───────── 모델 ───────── */
const pct = (arr: number[], p: number) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const i = (s.length - 1) * p;
  return s[Math.floor(i)] + (s[Math.ceil(i)] - s[Math.floor(i)]) * (i - Math.floor(i));
};
const hhmm = (bin: number) => `${String(Math.floor((bin * BIN) / 60)).padStart(2, "0")}:${String((bin * BIN) % 60).padStart(2, "0")}`;
const binOf = (t: string) => Math.floor((+t.slice(0, 2) * 60 + +t.slice(3, 5)) / BIN);

interface EvSample {
  date: string;
  title: string;
  venue?: string;
  scale: Scale;
  dayType: DayKind;
  weather: Weather;
  endBin: number;
  endMethod: "surge" | "linked-window" | "assumed";
  exc: number[];
  occ: number[];
}

function build(): ExitModel {
  const all = [...days.entries()].filter(([d]) => inPeriod(d)).sort(([a], [b]) => a.localeCompare(b));
  const records = all.reduce((s, [, d]) => s + d.records, 0);
  const missing = all.reduce((s, [, d]) => s + d.missingExit, 0);

  // 출구 처리용량: 10분 출차의 상위 0.5% 값(피크 처리량)을 처리용량으로 추정
  // 출구 처리용량: 행사일 저녁(17시~) 10분 최대 출차량의 75분위 = 피크 처리량 (행사일이 3일 미만이면 전체 bin 의 99.9분위)
  const evPeaks = all.filter(([d]) => eventsByDay.has(d)).map(([, d]) => Math.max(...Array.from(d.exits).slice(binOf("17:00"))));
  const binsAll: number[] = [];
  all.forEach(([, d]) => d.exits.forEach((v) => binsAll.push(v)));
  const cap10 = evPeaks.length >= 3 ? pct(evPeaks, 0.75) : pct(binsAll, 0.999);
  const capacityPerMin = Math.round((cap10 / BIN) * 10) / 10;

  // 비행사일 기준선: (요일유형, bin) 중앙값
  const baseline: Record<DayKind, number[]> = { weekday: [], weekend: [] };
  for (const dt of ["weekday", "weekend"] as DayKind[]) {
    const nd = all.filter(([d]) => !eventsByDay.has(d) && dayType(d) === dt);
    for (let b = 0; b < BINS; b++) baseline[dt][b] = pct(nd.map(([, x]) => x.exits[b]), 0.5);
  }
  // 점유(누적 입차-출차) 프로파일 — 만차 예상시각용
  const occOf = (d: Day) => {
    const o: number[] = [];
    let c = 0;
    for (let b = 0; b < BINS; b++) o.push((c += d.entries[b] - d.exits[b]));
    return o;
  };
  const occupancyCapacityEst = Math.round(pct(all.map(([, d]) => Math.max(...occOf(d))), 0.98));

  // 행사 샘플: 종료시각 역추정 + 종료 후 초과출차
  const samples: EvSample[] = [];
  for (const [date, d] of all) {
    const evs = eventsByDay.get(date);
    if (!evs) continue;
    const dt = dayType(date);
    const exc = Array.from(d.exits, (v, b) => v - baseline[dt][b]);
    const winFrom = binOf(dt === "weekend" ? "17:00" : "19:30");
    const win = exc.slice(winFrom, BINS - 2);
    const mx = Math.max(...win);
    const sd = Math.sqrt(exc.reduce((s, v) => s + v * v, 0) / BINS);
    let endBin = binOf(dt === "weekend" ? A.startWeekend : A.startWeekday) + Math.round(A.runtimeMin / BIN);
    let endMethod: EvSample["endMethod"] = "assumed";
    const wEnd = evs[0]?.windowEndMin;
    if (wEnd) {
      endBin = Math.min(BINS - 2, Math.floor(wEnd / BIN) - 6); // 공연명이 붙은 마지막 시각+1h 의 1시간 전을 종료로 가정
      endMethod = "linked-window";
    }
    if (mx > 3 * sd && mx > 20) {
      endBin = winFrom + win.findIndex((v) => v >= A.surgeShare * mx);
      endMethod = "surge";
    }
    const top = evs.reduce((a, b) => (SCALE_RANK[scaleOf(b)] > SCALE_RANK[scaleOf(a)] ? b : a));
    samples.push({
      date,
      title: evs.map((e) => e.title).join(" / "),
      venue: top.venue,
      scale: scaleOf(top),
      dayType: dt,
      weather: rainDays.has(date) ? "rain" : "clear",
      endBin,
      endMethod,
      exc: Array.from({ length: K }, (_, k) => Math.max(0, Math.round(exc[endBin + k] ?? 0))),
      occ: occOf(d),
    });
  }

  const train = samples.filter((s) => s.date < A.holdoutFrom);
  const test = samples.filter((s) => s.date >= A.holdoutFrom);

  const keyOf = (s: { scale: string; dayType: string; weather: string }) => `${s.scale}|${s.dayType}|${s.weather}`;
  const groupFor = (pool: EvSample[], key: string): { from: string; items: EvSample[] } => {
    const [sc, dt, w] = key.split("|");
    const tries = [key, `${sc}|*|${w}`, `${sc}|${dt}|*`, `${sc}|*|*`, "*|*|*"];
    for (const t of tries) {
      const [a, b, c] = t.split("|");
      const items = pool.filter((s) => (a === "*" || s.scale === a) && (b === "*" || s.dayType === b) && (c === "*" || s.weather === c));
      if (items.length >= A.minGroup || t === "*|*|*") return { from: t, items };
    }
    return { from: "*|*|*", items: pool };
  };

  // 대기 = (누적 출차희망 D(t) - 누적 실제출차 S(t)) / 행사차량 처리가능량, 행사별로 계산한 뒤 분위수를 취한다
  const waitOf = (exc: number[], effCap: number) => {
    const N = exc.reduce((a, b) => a + b, 0);
    return Array.from({ length: K + 1 }, (_, i) => {
      const t = i * BIN;
      const D = N * (1 - Math.exp(-t / A.demandTauMin));
      const S = exc.slice(0, i).reduce((a, b) => a + b, 0);
      return Math.max(0, (D - S) / effCap);
    });
  };
  const curveFrom = (items: EvSample[], from: string, baseRate: number): ExitCurve => {
    const effCap = Math.max(5, capacityPerMin - baseRate);
    const p = (q: number) => Array.from({ length: K }, (_, k) => Math.round(pct(items.map((s) => s.exc[k]), q)));
    const tot = (q: number) => Math.round(pct(items.map((s) => s.exc.reduce((a, b) => a + b, 0)), q));
    const waits = items.map((s) => waitOf(s.exc, effCap));
    const wq = (q: number) => Array.from({ length: K + 1 }, (_, i) => Math.round(pct(waits.map((w) => w[i]), q)));
    return { n: items.length, from, exits: { p50: p(0.5), p90: p(0.9) }, wait: { p50: wq(0.5), p90: wq(0.9) }, total: { p50: tot(0.5), p90: tot(0.9) } };
  };

  const curves: Record<string, ExitCurve> = {};
  for (const sc of ["small", "medium", "large"])
    for (const dt of ["weekday", "weekend"])
      for (const w of ["clear", "rain"]) {
        const key = `${sc}|${dt}|${w}`;
        const g = groupFor(samples, key);
        const endB = binOf(dt === "weekend" ? "19:30" : "22:00");
        curves[key] = curveFrom(g.items, g.from, (baseline[dt as DayKind][endB] ?? 0) / BIN);
      }

  // 홀드아웃 검증 (train 으로만 만든 p50 곡선 vs 실제)
  const clearMin = (ex: number[]) => {
    const tot = ex.reduce((a, b) => a + b, 0);
    let c = 0;
    for (let k = 0; k < ex.length; k++) if ((c += ex[k]) >= 0.9 * tot) return (k + 1) * BIN;
    return K * BIN;
  };
  const meanCurve = Array.from({ length: K }, (_, k) => train.reduce((s, x) => s + x.exc[k], 0) / Math.max(1, train.length));
  let mae = 0;
  let base = 0;
  let maeClr = 0;
  const postEvents: PostEvent[] = test.map((s) => {
    const g = groupFor(train, keyOf(s));
    const pred = Array.from({ length: K }, (_, k) => Math.round(pct(g.items.map((x) => x.exc[k]), 0.5)));
    const m = pred.reduce((a, v, k) => a + Math.abs(v - s.exc[k]), 0) / K;
    mae += m;
    base += meanCurve.reduce((a, v, k) => a + Math.abs(v - s.exc[k]), 0) / K;
    maeClr += Math.abs(clearMin(pred) - clearMin(s.exc));
    return { date: s.date, title: s.title, venue: s.venue, scale: s.scale, dayType: s.dayType, weather: s.weather, estEnd: hhmm(s.endBin), endMethod: s.endMethod, actual: s.exc, predicted: pred, mae: Math.round(m * 10) / 10, actualClearMin: clearMin(s.exc), predictedClearMin: clearMin(pred) };
  });
  const nT = Math.max(1, test.length);

  // 점유 프로파일 (규모|요일유형, 6bin=1시간 단위로 축약)
  const occupancy: Record<string, number[]> = {};
  for (const sc of ["none", "small", "medium", "large"])
    for (const dt of ["weekday", "weekend"] as DayKind[]) {
      const pool =
        sc === "none"
          ? all.filter(([d]) => !eventsByDay.has(d) && dayType(d) === dt).map(([, d]) => occOf(d))
          : samples.filter((s) => s.scale === sc && s.dayType === dt).map((s) => s.occ);
      if (!pool.length) continue;
      occupancy[`${sc}|${dt}`] = Array.from({ length: 24 }, (_, h) => Math.round(pct(pool.map((o) => o[h * 6 + 5]), 0.5)));
    }

  return {
    basis,
    generatedAt: new Date().toISOString(),
    inputs: { records, excludedMissingExit: missing, incompleteDaysExcluded: incompleteDays.length, days: all.length, eventDays: samples.length, eventsUsed: events.length, source: `${sourceDesc} · 행사: ${eventSource}` },
    assumptions: {
      "공연 시작(평일)": A.startWeekday,
      "공연 시작(주말·공휴일)": A.startWeekend,
      "러닝타임(분)": A.runtimeMin,
      "출차 희망 시간상수 τ(분)": A.demandTauMin,
      "종료시각 역추정 기준": `기준선 대비 초과출차가 최대치의 ${A.surgeShare * 100}%를 처음 넘는 10분 구간`,
      "장소 미상 공연의 규모": "medium",
      "관람객→규모": "1만 명 이상 대규모 / 3천 명 이상 중규모 / 그 외 소규모",
      "관람객→차량(합성)": "관람객 × 0.22",
      "비 오는 날": "연계 데이터 일 강수합 ≥ 1mm",
      "공연장별 규모": "lib/data/venues.ts (가정)",
      "검증 홀드아웃": `${A.holdoutFrom} 이후`,
      "그룹 최소 표본": A.minGroup,
    },
    capacityPerMin,
    binMinutes: 10,
    curves,
    occupancy,
    occupancyCapacityEst,
    validation: { holdout: `${A.holdoutFrom}~${PERIOD.to}`, events: test.length, maeExitsPer10min: Math.round((mae / nT) * 10) / 10, baselineMae: Math.round((base / nT) * 10) / 10, maeClearMin: Math.round(maeClr / nT) },
    postEvents,
  };
}

/* ───────── 실행 ───────── */
async function main() {
const forceSynthetic = process.argv.includes("--synthetic");
if (forceSynthetic || !(await loadReal())) {
  if (!forceSynthetic) console.log("실데이터(data/raw/inout.csv|jsonl) 없음 → 합성 데이터로 시연용 모델 생성");
  synthesize();
}
if (basis === "real") {
  // 2025 원본은 8·9월이 표본(하루 약 1/4), 11·12월은 7일까지만 있다(행 수가 정확히 65,534건 → 잘림). 하루 입차가 중앙값의 40% 미만인 날은 뺀다.
  const counts = [...days.values()].map((d) => d.records).filter((n) => n > 0).sort((a, b) => a - b);
  const medDay = counts[Math.floor(counts.length / 2)];
  for (const [d, x] of [...days.entries()]) if (x.records < medDay * 0.4) {
    days.delete(d);
    incompleteDays.push(d);
  }
  incompleteDays = incompleteDays.sort();
  console.log(`불완전한 날 ${incompleteDays.length}일 제외 (하루 입차 중앙값 ${medDay}건의 40% 미만)`);
  const ds = [...days.keys()].filter((d) => days.get(d)!.records > 0).sort();
  // 기간 앞뒤의 '전날 입차 → 다음날 출차' 잔여만 있는 날 제외
  PERIOD.from = ds[0];
  PERIOD.to = ds.at(-1)!;
  const n = Math.round((Date.parse(PERIOD.to) - Date.parse(PERIOD.from)) / 86400000);
  A.holdoutFrom = new Date(Date.parse(PERIOD.from) + Math.floor(n * 0.75) * 86400000).toISOString().slice(0, 10);
  detectEventDays();
}
const model = build();
mkdirSync("data/processed", { recursive: true });
writeFileSync("data/processed/exit-model.json", JSON.stringify(model));
// 원본이 잘린 날 목록 → process-linked 가 연계 데이터의 같은 날을 suspect 로 표시 (D-026)
if (basis === "real") writeFileSync("data/processed/_inout-incomplete-days.json", JSON.stringify({ generatedAt: new Date().toISOString(), rule: "하루 입차가 중앙값의 40% 미만(원본 잘림: 8·9월 표본, 11·12월 8일 이후 없음)", days: incompleteDays }));

// 일별 요약 (inout 어댑터용): 실데이터면 processed, 합성이면 fixtures
const daily = [...days.entries()]
  .filter(([d]) => inPeriod(d))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([date, d]) => {
    const ex = Array.from(d.exits);
    const peak = ex.indexOf(Math.max(...ex));
    return { date, entries: d.records, exits: Math.round(ex.reduce((a, b) => a + b, 0)), missingExit: d.missingExit, peakExitHour: Math.floor((peak * BIN) / 60) };
  });
const dailyPath = basis === "real" ? "data/processed/inout.json" : "data/fixtures/inout.json";
writeFileSync(dailyPath, JSON.stringify({ fetchedAt: model.generatedAt, note: basis === "real" ? undefined : "합성 데이터 일별 요약(시연용). 실데이터 확보 시 data/processed/inout.json 으로 대체.", items: daily }));

// 연계 데이터(linked) 형태의 시간대별 샘플 — 합성일 때만 fixture 로 기록 (실데이터는 KCISA live)
if (basis === "synthetic") {
  const hours: { date: string; hour: number; carsIn: number; carsOut: number; eventTitle?: string; rainMm?: number }[] = [];
  for (const [date, d] of [...days.entries()].filter(([dd]) => eventsByDay.has(dd)).slice(0, 14)) {
    for (let h = 0; h < 24; h++) {
      const sum = (arr: Float64Array) => Math.round(arr.slice(h * 6, h * 6 + 6).reduce((x, y) => x + y, 0));
      hours.push({ date, hour: h, carsIn: sum(d.entries), carsOut: sum(d.exits), eventTitle: eventsByDay.get(date)?.[0]?.title, rainMm: rainDays.has(date) ? 1 : 0 });
    }
  }
  writeFileSync("data/fixtures/linked.json", JSON.stringify({ fetchedAt: model.generatedAt, note: "합성 샘플(시간대별 입·출차/공연/강수). 실제 연계 데이터(7,803건)는 KCISA 키 입력 시 반영.", items: hours }));
}
const v = model.validation;
const lines = [
  `# 출차 모델 결과 (${model.basis === "synthetic" ? "⚠ 합성 데이터 기반 — 시연용" : "실데이터 기반"})`,
  "",
  `- 생성: ${model.generatedAt}`,
  `- 입력: ${model.inputs.source}`,
  `- 레코드 ${model.inputs.records.toLocaleString()}건 · 출차일시 누락(장기주차) 제외 ${model.inputs.excludedMissingExit.toLocaleString()}건 · 원본이 잘린 날 제외 ${incompleteDays.length}일 · 행사일 ${model.inputs.eventDays}일`,
  `- 추정 출구 처리용량: ${model.capacityPerMin}대/분 (행사일 저녁 10분 최대 출차량의 75분위 기준)`,
  `- 추정 동시 주차 최대(98분위): ${model.occupancyCapacityEst.toLocaleString()}대`,
  `- 홀드아웃(${v.holdout}, 행사 ${v.events}건): 10분당 출차 MAE **${v.maeExitsPer10min}대** (기준모델 평균곡선 ${v.baselineMae}대), 90% 출차 완료시각 MAE ${v.maeClearMin}분`,
  "",
  "| 그룹 | n | 0분 대기 p50/p90 | 30분 뒤 | 60분 뒤 |",
  "|---|---|---|---|---|",
  ...Object.entries(model.curves).map(([k, c]) => `| ${k}${c.from !== k ? ` (←${c.from})` : ""} | ${c.n} | ${c.wait.p50[0]}/${c.wait.p90[0]}분 | ${c.wait.p50[3]}/${c.wait.p90[3]}분 | ${c.wait.p50[6]}/${c.wait.p90[6]}분 |`),
];
writeFileSync("docs/model-results.md", lines.join("\n") + "\n");
console.log(lines.slice(0, 8).join("\n"));
}
void main();
