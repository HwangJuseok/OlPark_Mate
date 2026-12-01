/**
 * 주차 점유율 범위 맞추기 전후 비교 — data/processed/parking-calibration.json(세 구역 기준)과 그 previous(공원 전체 기준)를
 * 같은 세 구역 재차 값에 적용해 혼잡 단계가 어떻게 달라지는지 표로 만든다.
 * 입력 값: 오늘(2026-11-29) 공연의 사전 고정 예측(공연 중 최대 재차 p50·p90) + 수집기 CSV 의 17:00 무렵 실측(있으면)
 * 사용: npx tsx scripts/parking-scope-compare.ts → docs/parking-scope.md
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { liveComparable, liveLongTermEst, parkingBaseline } from "../lib/data/parkingBaseline";

const cal = JSON.parse(readFileSync("data/processed/parking-calibration.json", "utf8"));
const P = cal.previous as { capacityEst: number; busyPct: number; fullPct: number };
const N = { capacityEst: cal.capacityEst as number, busyPct: cal.thresholds.busyPct as number, fullPct: cal.thresholds.fullPct as number };
const level = (v: number, c: { capacityEst: number; busyPct: number; fullPct: number }) => {
  const p = Math.round((v / c.capacityEst) * 100);
  return { p, lv: p >= c.fullPct ? "만차" : p >= c.busyPct ? "혼잡" : "원활" };
};
const pred = JSON.parse(readFileSync("data/live-scoring/2026-11-29.prediction.json", "utf8"));
const rows: [string, number][] = [
  ["사전 고정 예측: 공연 중 최대 재차 중앙값", pred.model.maxDuringShow.p50],
  ["사전 고정 예측: 공연 중 최대 재차 90% 상단", pred.model.maxDuringShow.p90],
];
// 수집기 기록 중 17:00 에 가장 가까운 ok 값(±10분) — 읽기만 한다
const files = existsSync("data/live-scoring") ? readdirSync("data/live-scoring").filter((f) => f.startsWith("2026-11-29") && f.endsWith(".csv")) : [];
let best: [number, number, string] | null = null;
const t17 = Date.parse("2026-11-29T17:00:00+09:00");
for (const f of files)
  for (const l of readFileSync(`data/live-scoring/${f}`, "utf8").split(/\r?\n/).slice(1)) {
    const [ts, v, st] = l.split(",");
    if (st !== "ok" || !v) continue;
    const d = Math.abs(Date.parse(ts.replace(" ", "T") + "+09:00") - t17);
    if (d <= 10 * 60e3 && (!best || d < best[0])) best = [d, Number(v), ts];
  }
if (best) rows.unshift([`실측 17:00 무렵(${best[2]})`, best[1]]);

// D-085 낮 시간 보정: 장기 주차 추정분(심야 바닥값 중앙값 − 그날 요일 유형·시간대 2025 중앙값)을 parking-hour-baseline.json 에서 계산
const base = parkingBaseline()!;
const floor = base.liveNightFloor!;
const est = liveLongTermEst(base)!;
const floorHour = Number(floor.window.slice(0, 2));
const u9 = base.hours.weekday[9];
const cmpHours = (dt: "weekday" | "weekend") => {
  const hs = [...Array(24).keys()].filter((h) => liveComparable(dt, h, base));
  return `${hs[0]} ~ ${hs.at(-1)}시`;
};
const thr = (c: typeof N) => `혼잡 ${c.busyPct}%(${Math.round((c.capacityEst * c.busyPct) / 100).toLocaleString()}대) · 만차 ${c.fullPct}%(${Math.round((c.capacityEst * c.fullPct) / 100).toLocaleString()}대)`;
const md = [
  "# 주차 점유율: 분모·기준의 범위 맞추기",
  "",
  `\`npx tsx scripts/parking-scope-compare.ts\` 출력(${new Date().toISOString()}). 보정값은 \`npx tsx scripts/calibrate-parking.ts\`(→ \`data/processed/parking-calibration.json\`).`,
  "",
  "## 무엇이 어긋나 있었나",
  "",
  "- 실시간 주차 API(`parking_sum`)는 **동2·남2·북2 세 구역 합계**다.",
  `- 예전 분모 ${P.capacityEst.toLocaleString()}대는 \`scripts/build-exit-model.ts\`가 **모든 입구(공원 전체)**의 하루 최대 재차로 낸 98분위였다.`,
  `- 예전 혼잡·만차 기준 ${P.busyPct}%·${P.fullPct}%는 연계 데이터 '주차대수'로 잡았다. 이 값도 공원 전체 재차다([data-coverage.md](data-coverage.md)에서 원본 전체 입구 재차와 같은 값으로 확인).`,
  "- 그래서 세 구역 값을 공원 전체 분모로 나눠 점유율을 실제보다 낮게 보였다.",
  "",
  "## 바꾼 것",
  "",
  `- 2025 입출차 기록에는 입구(게이트) 이름이 있어 세 구역만 따로 셀 수 있다. 분모와 기준을 모두 **세 구역 범위**로 다시 계산했다: ${cal.basis}.`,
  `- 분모 **${N.capacityEst.toLocaleString()}대**(예전 ${P.capacityEst.toLocaleString()}대). 기준: ${thr(N)}. 예전 기준은 ${thr(P)}이었다.`,
  `- 기준 계산: ${cal.thresholds.method}. 맞댄 기록 ${cal.congestionJoin.matched}건이고, 등급별 중앙값은 원활 ${cal.congestionJoin.perLevel.smooth.median} · 혼잡 ${cal.congestionJoin.perLevel.busy.median} · 만차 ${cal.congestionJoin.perLevel.full.median}대다.`,
  `- 한계: ${cal.note}`,
  "- **한 함수**: 홈 주차 카드, 챗봇, MCP `get_parking_status`, 출차 예보·대시보드의 실시간 주차 표시는 모두 `lib/data/adapters/parkingLive.ts`의 `withOccupancy`로 점유율과 단계를 계산한다.",
  "- 대시보드의 '시간대별 주차 점유(예상)' 곡선과 '만차 예상 시각'은 공원 전체(모든 입구) 예보라 공원 전체 분모를 그대로 쓴다. 화면에 범위를 적었다.",
  "",
  "## 오늘(2026-11-29) 공연 시점: 같은 세 구역 값의 단계 변화",
  "",
  "| 값 | 세 구역 재차 | 예전(공원 전체 분모) | 지금(세 구역 분모) |",
  "|---|---|---|---|",
  ...rows.map(([n, v]) => {
    const a = level(v, P), b = level(v, N);
    return `| ${n} | ${v.toLocaleString()}대 | ${a.p}% ${a.lv} | ${b.p}% ${b.lv} |`;
  }),
  "",
  best ? "" : "- 17:00 실측은 아직 수집 전이다. 채점 때 이 스크립트를 다시 돌려 실측 줄을 넣는다.",
  "",
  "## 사전 고정 나우캐스트·채점 규칙과의 관계",
  "",
  "- **영향 없음.** 사전 고정 예측(`2026-11-29.prediction.json`), 채점 규칙(`2026-11-29-rules.md`), 나우캐스트 모델(`nowcast-model.json`)과 규칙(`2026-11-29-nowcast.md`)은 모두 세 구역 **재차 대수**와 그 감소량만 쓴다. 점유율(%)이나 혼잡·만차 기준은 쓰지 않는다.",
  "- 그래서 이 변경은 오늘 채점 결과를 바꾸지 않는다. 사전 고정 파일은 수정하지 않았다(해시 그대로).",
  "",
  "## 낮 시간 보정: 장기 주차 추정분을 뺀다 (2026-12-01, D-085)",
  "",
  `- 위 표의 단계는 실시간 **원시** 대수에 분모·기준을 그대로 적용한 것이다. 2026-12-01(화, 공연 없는 날) 09:05·09:10 실측 2,103·2,107대는 평일 9시 2025 중앙값 ${u9.median.toLocaleString()}대(상위 10% ${u9.p90.toLocaleString()}대)보다 약 750대 많아 68 ~ 69% '만차에 가까움'으로 나왔다.`,
  `- 실시간 집계는 심야에도 약 ${floor.median.toLocaleString()}대 아래로 잘 내려가지 않는다(${floor.date} ${floor.window} 실측). 제공 기관(공공데이터포털 15168686 상세)은 "장기 주차인경우에는 종료일이 표기가 되어 있지 않아 실제 주차대수정보가 정확하지 않을수 있습니다"라고 적었다.`,
  `- 그래서 견줄 수 있는 시간대(평일 ${cmpHours("weekday")}, 주말·공휴일 ${cmpHours("weekend")})의 실시간 값은 **장기 주차 추정분 ${est.toLocaleString()}대**를 뺀 보정 대수 max(0, 대수 − ${est.toLocaleString()})로 단계·점유율·평소 대비·공연일 최대 대비를 낸다. 추정분 = 심야 바닥값 중앙값 ${floor.median.toLocaleString()}대 − 그날(${floor.date}) 같은 요일 유형 ${floorHour}시의 2025 재차 중앙값 ${(floor.median - est).toLocaleString()}대(\`liveLongTermEst\`, \`data/processed/parking-hour-baseline.json\` 값에서 계산). **${floor.date} 하룻밤 심야 실측에 근거한 추정**이다.`,
  "- 분모·기준(위)·견줄 수 있는 시간대의 정의는 그대로다. 홈 주차 카드·챗봇·MCP 는 원시 대수와 보정 대수를 함께 보여 준다(`judgement.correctedTotal`·`longTermEst`·`rawOccupancyPct`). 심야·이른 아침은 판단 보류(D-084) 그대로다.",
  "",
  "| 값 | 세 구역 재차(원시) | 원시 기준 | 보정 대수 | 보정 기준(D-085) |",
  "|---|---|---|---|---|",
  ...rows.map(([n, v]) => {
    const a = level(v, N), c = Math.max(0, v - est), b = level(c, N);
    return `| ${n} | ${v.toLocaleString()}대 | ${a.p}% ${a.lv} | ${c.toLocaleString()}대 | ${b.p}% ${b.lv} |`;
  }),
  ...[["2026-12-01(화) 09:05 실측", 2103], ["2026-12-01(화) 09:10 실측", 2107]].map(([n, v]) => {
    const a = level(v as number, N), c = Math.max(0, (v as number) - est), b = level(c, N);
    return `| ${n} | ${(v as number).toLocaleString()}대 | ${a.p}% ${a.lv} | ${c.toLocaleString()}대 | ${b.p}% ${b.lv} |`;
  }),
  "",
  "- 사전 고정 예측·채점·나우캐스트는 대수만 쓰므로 이 보정의 영향을 받지 않는다(위 절과 같음).",
  "",
];
writeFileSync("docs/parking-scope.md", md.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n"));
console.log(md.slice(-20).join("\n"));
