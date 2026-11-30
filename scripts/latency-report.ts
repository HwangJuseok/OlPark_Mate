/**
 * docs/api-latency.md 생성(D-077) — scripts/measure-latency.ts 가 남긴 전(before)·후(after) JSON 을 표로 만든다. 숫자는 측정 파일에서만 가져온다.
 * 사용: npx tsx scripts/latency-report.ts <before.json> <after.json> [deployed-modes.json] [--recheck=<odcloud 재측정.json>]
 */
import { readFileSync, writeFileSync } from "node:fs";

type Run = { ms: number; mode: string; count: number; error?: string; errorKind?: string; calls: number; bytes: number };
type Row = { key: string; auth: string; background: boolean; runs: Run[]; median: number; max: number };
type File = { measuredAt: string; runs: number; rows: Row[] };

const before = JSON.parse(readFileSync(process.argv[2], "utf8")) as File;
const after = JSON.parse(readFileSync(process.argv[3], "utf8")) as File;
const deployed = process.argv[4] && !process.argv[4].startsWith("--") ? (JSON.parse(readFileSync(process.argv[4], "utf8")) as { checkedAt: string; loadMs: number; modes: Record<string, string> }) : null;
const recheckFile = process.argv.find((a) => a.startsWith("--recheck="))?.slice(10);
const recheck = recheckFile ? (JSON.parse(readFileSync(recheckFile, "utf8")) as File) : null;

/** 느린 원인·조치(코드 변경과 실측에서 확인한 것만) */
const NOTE: Record<string, { cause: string; action: string; external: boolean }> = {
  perf: { cause: "응답이 큼(1,000행×2페이지 8.3MB) + 순차 페이지(호출 제한 5초당 1회) + 연계기관 검색 인자(keyword)를 쓰지 않고 전체를 받아 걸러 냄(59,081건 중 한국체육산업개발 약 32건 — '필터 인자 없음'은 틀린 기록, D-083)", action: "없음 — 배경 갱신·저장본·6시간 캐시 유지. 실패 1회는 30초 타임아웃(원천 지연)", external: true },
  sportsCenter: { cause: "응답이 큼(50건 35.6MB — 본문 HTML 에 이미지가 base64 로 들어 있음)", action: "타임아웃 12→30초(배경), Next 캐시 no-store(2MB 초과 응답은 캐시 실패 경고에 키가 든 URL 이 남음)", external: true },
  kopis: { cause: "순차 상세 호출(목록 1 + 공연별 상세 26회, 150ms 간격)", action: "상세를 동시 4개로 병렬(mapLimit, KOPIS 동시 4개 이하)", external: false },
  lostItems: { cause: "원천 서버 지연(간헐 504·15초 타임아웃) + 첫 페이지만 받아 최신 공고 누락(정렬 인자 없음, 최신은 마지막 페이지)", action: "totalCount 로 마지막 1,000행 구간을 한 번에(numOfRows 1,007) — 2부 유실물", external: true },
  inout2025: { cause: "재시도·대기(연결 확인 1행 요청이 5초 제한에 걸려 429 → 5.5초 뒤 재시도)", action: "없음(/developers 상태 점검 전용, 화면 미사용)", external: true },
  events: { cause: "응답이 큼(1,000행×3페이지 6.7MB) + 순차 페이지(5초당 1회)", action: "없음 — 배경 갱신·하루 캐시 유지", external: true },
  poolCourses: { cause: "행 수 상한(5,000) 초과 판정 전까지 5페이지(5.7MB)를 받음", action: "첫 페이지 totalCount 로 즉시 중단(1회 호출)", external: false },
  bundangCourses: { cause: "행 수 상한 초과 판정 전까지 페이지를 받음", action: "첫 페이지에서 중단", external: false },
  ilsanCourses: { cause: "행 수 상한 초과 판정 전까지 페이지를 받음", action: "첫 페이지에서 중단", external: false },
  operations: { cause: "응답 형식 오류(123,808건이 항목명만, 수치 없음) → 늘 샘플", action: "없음(원천 문제, docs/data-feedback.md)", external: true },
  news: { cause: "원천 서버 첫 응답 지연(6.0초 → 이후 0.2초)", action: "없음 — 배경 갱신", external: true },
  library: { cause: "원천 서버 간헐 지연(4.7초 1회)", action: "없음 — 배경 갱신", external: true },
  kmaForecast: { cause: "원천 응답 약 1초(1,000행 JSON)", action: "없음 — Open-Meteo 와 병렬(D-073)", external: true },
  nearbyFacilities: { cause: "2페이지(1,628곳, 1.7MB)", action: "없음 — 배경 갱신·하루 캐시", external: true },
  ilsan: { cause: "응답이 큼(50건 1.7MB)", action: "없음 — 화면 대기 2.5초 안(중앙값 0.5초)", external: true },
  bundang: { cause: "첫 응답 1.4초(이후 0.2초)", action: "없음 — 화면 대기 2.5초 안", external: true },
  eventsEn: { cause: "odcloud 2회 호출(Swagger + 데이터), 인스턴스마다 첫 요청", action: "작은 odcloud 데이터셋에 Next 데이터 캐시(revalidate) 적용 → 인스턴스 간 공유", external: false },
};
const SMALL_ODCLOUD = ["faq", "lawn", "skatingEvents", "sportsEvents", "sportsCourses", "monthlyParking", "hotNews", "sportsItems", "facilities", "realistic", "parkingCongestion"];
for (const k of SMALL_ODCLOUD) NOTE[k] ??= { cause: "odcloud 2회 호출(Swagger + 데이터)", action: "Next 데이터 캐시(revalidate) 적용", external: false };

const fmt = (n: number) => n.toLocaleString("en-US");
const modes = (r: Row) => r.runs.map((x) => x.mode).join("/");
const err = (r: Row) => [...new Set(r.runs.filter((x) => x.error).map((x) => `${x.errorKind ?? "other"}: ${x.error}`))].join("; ");
const kb = (r: Row) => Math.max(...r.runs.map((x) => x.bytes));
const calls = (r: Row) => r.runs.map((x) => x.calls).join("/");
const byKey = (f: File) => new Map(f.rows.map((r) => [r.key, r]));
const B = byKey(before), A = byKey(after);
const keys = [...new Set([...before.rows.map((r) => r.key), ...after.rows.map((r) => r.key)])].sort((a, b) => (A.get(b)?.median ?? 0) - (A.get(a)?.median ?? 0));

const liveCount = (f: File) => f.rows.filter((r) => r.runs.some((x) => x.mode === "live")).length;
const stuck = (f: File, mode: string) => f.rows.filter((r) => r.runs.every((x) => x.mode === mode) && r.runs.some((x) => x.calls > 0 || x.error)).map((r) => r.key);

const L: string[] = [];
L.push("# 외부 API 지연 전수 측정 (D-077)");
L.push("");
L.push(`측정: \`scripts/measure-latency.ts\`(어댑터마다 \`loadFresh()\` ${before.runs}회, 문화데이터광장은 호출 사이 5초·한 줄로 차례로, 그 밖은 다른 한 줄) → 표는 \`scripts/latency-report.ts\` 가 측정 JSON 에서 만든다. 로컬(서울, 2026-11-30), TMAP 제외(별도 1회·저장 금지).`);
L.push(`- 전: ${before.measuredAt.slice(0, 16)}Z · 후: ${after.measuredAt.slice(0, 16)}Z`);
L.push(`- 전 측정의 호출 횟수·바이트는 두 줄이 동시에 돌아 서로 섞였다(어댑터 시작·끝 사이의 모든 fetch 를 셈). 후 측정부터 AsyncLocalStorage 로 어댑터별로 귀속시켰으므로 **크기·호출 횟수는 후 측정 값**을 쓴다(응답 크기는 수정과 무관한 원천 속성). 소요 시간은 전·후 모두 어댑터별 실측이다.`);
L.push("");
L.push("## 전/후 요약");
L.push(`| | 전 | 후 |`);
L.push(`|---|---|---|`);
L.push(`| 한 번이라도 live 성공한 데이터셋 | ${liveCount(before)} | ${liveCount(after)} |`);
L.push(`| 늘 fixture(샘플)에 갇힌 데이터셋 | ${stuck(before, "fixture").length} (${stuck(before, "fixture").join(", ")}) | ${stuck(after, "fixture").length} (${stuck(after, "fixture").join(", ")}) |`);
L.push(`| 실시간을 시도하지만 늘 file 인 데이터셋 | ${stuck(before, "file").length} (${stuck(before, "file").join(", ") || "—"}) | ${stuck(after, "file").length} (${stuck(after, "file").join(", ") || "—"}) |`);
L.push("");
L.push("## 데이터셋별 (후 측정 중앙값 내림차순)");
L.push("| 키 | 배경 | 전 중앙값 | 전 최대 | 전 mode | 후 중앙값 | 후 최대 | 후 mode | 행 수 | 응답(최대) | 호출 횟수(후) | 적용 타임아웃 | 느린 원인 | 조치 | 외부 원인 |" + (deployed ? " 배포 /developers |" : ""));
L.push("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|" + (deployed ? "---|" : ""));
const TIMEOUT: Record<string, string> = { perf: "30초", sportsCenter: "30초(전 12초)", lostItems: "30초(전 15초)", kopis: "20초/호출", events: "20초", operations: "20초", kmaForecast: "2.5초", openMeteo: "2.5초", seoulCity: "2.5초", seoulSubway: "2.5초", odcloudSwagger: "2.5초" };
for (const k of keys) {
  const b = B.get(k), a = A.get(k);
  const r = a ?? b!;
  const bg = r.background;
  const to = TIMEOUT[k] ?? (r.auth === "kcisa" ? (bg ? "12초" : "2.5초") : r.auth === "dataGoKr" ? (bg ? "20초" : "2.5초") : "2.5초");
  const n = NOTE[k];
  const cnt = r.runs.map((x) => x.count);
  L.push(
    `| ${k} | ${bg ? "배경" : "화면 대기"} | ${b ? fmt(b.median) : "—"} | ${b ? fmt(b.max) : "—"} | ${b ? modes(b) : "—"} | ${a ? fmt(a.median) : "—"} | ${a ? fmt(a.max) : "—"} | ${a ? modes(a) : "—"} | ${Math.min(...cnt) === Math.max(...cnt) ? fmt(cnt[0]) : cnt.map(fmt).join("/")} | ${a ? `${fmt(Math.round(kb(a) / 1024))}KB` : "—"} | ${a ? calls(a) : "—"} | ${to} | ${n?.cause ?? (err(r) || "—")} | ${n?.action ?? "없음"} | ${n ? (n.external ? "예" : "아니오") : "—"} |` +
      (deployed ? ` ${deployed.modes[k] ?? "—"} |` : ""),
  );
}
L.push("");
L.push("## 오류 종류(전·후에 한 번이라도 난 것)");
for (const k of keys) {
  const e = [B.get(k), A.get(k)].filter(Boolean).map((r) => err(r!)).filter(Boolean);
  if (e.length) L.push(`- ${k}: ${[...new Set(e)].join(" / ")}`);
}
if (deployed) {
  L.push("");
  L.push(`## 배포본 /developers (${deployed.checkedAt.slice(0, 16)}Z, 페이지 응답 ${fmt(deployed.loadMs)}ms)`);
  L.push("설계상 저장본을 먼저 주는 데이터도 실시간 확인을 최대 8초 기다리므로, 8초 안에 못 끝난 데이터는 '저장본'으로 표시된다(정직한 표시).");
  const agg: Record<string, string[]> = {};
  for (const [k, m] of Object.entries(deployed.modes)) (agg[m] ??= []).push(k);
  for (const [m, ks] of Object.entries(agg)) L.push(`- ${m} ${ks.length}: ${ks.join(", ")}`);
}
if (recheck) {
  L.push("");
  L.push(`## odcloud 재측정 (${recheck.measuredAt.slice(0, 16)}Z)`);
  L.push("후 측정에서 odcloud(data.go.kr 자동변환 API) 데이터셋이 전보다 전반적으로 느렸다(예: eventsEn 65 → 1,679ms). 같은 URL 을 옵션만 바꿔(기본 · no-store · next.revalidate, 각 2회) 재어 보면 47~382ms 로 옵션과 무관했고(코드 변화가 원인이 아님), 그 뒤 odcloud 데이터셋만 다시 재면 아래와 같다 → 측정 시점의 원천 서버 응답 변동.");
  L.push("| 키 | 전 중앙값 | 후 중앙값 | 재측정 중앙값 | 재측정 최대 | 재측정 mode | 호출 횟수 |");
  L.push("|---|---|---|---|---|---|---|");
  for (const r of recheck.rows) L.push(`| ${r.key} | ${B.get(r.key) ? fmt(B.get(r.key)!.median) : "—"} | ${A.get(r.key) ? fmt(A.get(r.key)!.median) : "—"} | ${fmt(r.median)} | ${fmt(r.max)} | ${modes(r)} | ${calls(r)} |`);
}
L.push("");
L.push("## 인스턴스별 첫 요청(메모리 캐시 비어 있음)");
L.push("- Next 데이터 캐시(`next: { revalidate }`)는 인스턴스 간 공유되지만 2MB 를 넘는 응답은 들어가지 않고, 실패 시 Next 가 키가 든 전체 URL 을 경고 로그로 남긴다(실측) → 1,000행 이상 KCISA 페이지·35.6MB 스포츠센터 공지는 `no-store`(공유 안 됨, 이유 기록). 작은 odcloud 데이터셋·Swagger 문서는 이번에 캐시에 넣었다.");
L.push("- `/api/cron/refresh`(매일 05:00 KST)는 `datasetStatuses()`(어댑터마다 최대 8초 대기)와 날씨를 불러 그 인스턴스의 메모리 캐시를 데운다. 8초를 넘을 수 있는 공연정보(통합)(perf, 첫 호출 12~24초)·유실물(새 적재가 있을 때 2회 호출)은 호출을 시작만 하고 응답은 뒤에서 받아 캐시된다(`after()`).");
// D-083 절: 2026-12-01 실측(측정 파일 밖)이라 기록을 그대로 덧붙인다 — 다시 만들어도 지워지지 않게
L.push(...["", "## D-083: 공연정보(통합)(perf) — keyword 인자로 바꾼 뒤 (2026-12-01, 로컬 서울)", "이 절의 숫자는 위 D-077 측정 파일이 아니라 2026-12-01 실측이다(직접 호출 5회 + `scripts/measure-latency.ts <out> 3 perf` 1회 실행 + 어댑터 `loadFresh()` 1회). 위 표의 perf 줄은 바꾸기 전 기록으로 남긴다.", "", "| | 전(필터 없이 1~2페이지) | 후(`keyword=한국체육산업개발(주)` 1페이지) |", "|---|---|---|", "| 호출 | 2회(사이 5.5초 대기) | 1회 |", "| 응답 크기 | 8.5MB(4.69 + 3.81MB, 2026-12-01) · D-077 기록 8.3MB | 3.3MB(3,334,097바이트, 4회 모두 같음) |", "| 소요 시간 | 직접 호출 4.5 + 3.1초 + 대기 5.5초 ≈ 13.1초(2026-12-01) · D-077 어댑터 중앙값 13.6초, 최대 51.7초 | 어댑터 3회 24.3 · 2.4 · 2.4초(중앙값 2.4초), 어댑터 1회 12.3초, 직접 호출 18.2 · 2.3 · 2.0초 — 실행마다 첫 호출만 12 ~ 24초 |", "| 받는 항목 | 2,000행 중 한국체육산업개발 77건 | 1,000행 전부 한국체육산업개발(주) → 종료일 2024-12-01 이후 281건 |", "| 다가오는 공연(2026-12-01 이후 종료) | 21건 | 21건(같은 공연) |", "", "- 정책: 첫 호출이 여전히 12 ~ 24초라 **배경 갱신(저장본을 먼저 보여 줌)·30초 타임아웃·6시간 캐시는 그대로** 둔다. 화면을 막지 않는 구조는 바뀌지 않았다. 페이지 사이 5.5초 대기는 필요 없어져 뺐다.", "- 응답이 2MB 를 넘으므로 Next 데이터 캐시는 쓰지 않는다(numOfRows ≥ 500 → `cache: \"no-store\"`, 키가 든 주소가 경고 로그에 남지 않게).", "- 예전 표의 원인 '필터 인자 없음'은 틀렸다 — `keyword`(연계기관명) 인자가 있었다(D-083, docs/data-feedback.md)."]);
writeFileSync("docs/api-latency.md", L.join("\n") + "\n");
console.log(`→ docs/api-latency.md (${keys.length} datasets) live ${liveCount(before)}→${liveCount(after)}, fixture-stuck ${stuck(before, "fixture").length}→${stuck(after, "fixture").length}, file-stuck ${stuck(before, "file").length}→${stuck(after, "file").length}`);
