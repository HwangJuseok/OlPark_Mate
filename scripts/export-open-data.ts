/**
 * 정제 데이터 공개(CSV) — data/processed/ 중 이용허락상 재배포가 가능한 것만 data/open/ 에 CSV 로 내보낸다.
 *  - 고르는 기준: docs/dataset-titles.md 이용허락 표가 "이용허락범위 제한 없음"인 데이터에서 만든 것만.
 *    KOPIS(오픈API 약관)·TMAP(서비스 약관)·서울시 도시데이터(별도 조건)에서 온 값이 섞인 파일은 넣지 않는다
 *    (예: event-days.json 은 KOPIS 공연 제목·좌석 수가 섞여 제외). 유실물은 개인정보 가림 대상이라 제외.
 *  - 입출차 10분 재차 집계는 이미 data/validation/ 에 공개돼 있어 여기서는 그 위의 시간대별 기준선만 낸다.
 *  - UTF-8(BOM 포함, 엑셀에서 한글이 깨지지 않게), 쉼표 구분, 큰따옴표 이스케이프. 실행 시각을 넣지 않아 다시 만들어도 바이트가 같다.
 * 사용: npx tsx scripts/export-open-data.ts → data/open/*.csv, data/open/README.md
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const OUT = "data/open";
const read = <T>(f: string) => JSON.parse(readFileSync(`data/processed/${f}`, "utf8")) as T;
const cell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (head: string[], rows: unknown[][]) => "﻿" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

interface Spec {
  file: string;
  title: string;
  portal: string;
  license: string;
  provider: string;
  columns: string;
  processing: string;
  rows: number;
}
const specs: Spec[] = [];

// 1) 시간대별 주차 기준선(2025 입출차 → 세 구역 재차 분위수)
{
  type H = { hour: number; n: number; p25: number; median: number; p75: number; p90: number };
  const b = read<{ method: string; days: { complete: number; weekday: number; weekend: number; excluded: number }; hours: Record<"weekday" | "weekend", H[]> }>("parking-hour-baseline.json");
  const rows = (["weekday", "weekend"] as const).flatMap((dt) => b.hours[dt].map((h) => [dt, h.hour, h.n, h.p25, h.median, h.p75, h.p90]));
  writeFileSync(`${OUT}/parking-hour-baseline-2025.csv`, csv(["day_type", "hour", "days", "p25", "median", "p75", "p90"], rows));
  specs.push({
    file: "parking-hour-baseline-2025.csv",
    title: "한국체육산업개발주식회사_올림픽공원 입출차정보(전체구역)",
    portal: "https://www.data.go.kr/data/15159093/openapi.do",
    license: "이용허락범위 제한 없음",
    provider: "한국체육산업개발(주)",
    columns: "`day_type`(weekday = 평일, weekend = 주말·공휴일) · `hour`(0 ~ 23시) · `days`(집계한 날 수) · `p25`·`median`·`p75`·`p90`(그 시간에 주차해 있던 차 대수의 분위수, 대)",
    processing: `2025 입출차 기록에서 실시간 주차 API 와 같은 범위인 동2·남2·북2 세 구역 입구만 골라 10분마다 재차(주차 중인 차)를 셈(집계본 \`data/validation/occ10-2025.csv\`). 원본이 잘린 ${b.days.excluded}일을 빼고 완전한 ${b.days.complete}일(평일 ${b.days.weekday} · 주말·공휴일 ${b.days.weekend})만 썼다. 방법: ${b.method}. 생성 스크립트 \`scripts/build-parking-baseline.ts\`.`,
    rows: rows.length,
  });
}

// 2) 주차장 혼잡도 기록
{
  type R = { id: string; lotId: string; zone: string; level: string; levelKo: string; date: string; hour: number | null; rawTime: string };
  const d = read<{ items: R[] }>("parkingCongestion.json");
  const rows = d.items.map((r) => [r.id, r.lotId, r.zone, r.level, r.levelKo, r.date, r.hour, r.rawTime]);
  writeFileSync(`${OUT}/parking-congestion.csv`, csv(["id", "lot_id", "zone", "level", "level_ko", "date", "hour", "raw_time"], rows));
  specs.push({
    file: "parking-congestion.csv",
    title: "한국체육산업개발주식회사_주차장 혼잡도 정보",
    portal: "https://www.data.go.kr/data/15164156/fileData.do",
    license: "이용허락범위 제한 없음",
    provider: "한국체육산업개발(주)",
    columns: "`id`(원본 일련번호) · `lot_id`(주차장아이디) · `zone`(주차구역) · `level`(smooth/busy/full) · `level_ko`(원활/혼잡/만차, 원본 값) · `date`(등록일, YYYY-MM-DD) · `hour`(등록시간의 시) · `raw_time`(원본 등록시간)",
    processing: "원본 열 이름을 영문으로 바꾸고 혼잡도를 영문 코드로 함께 적음. 원본 등록시간의 분:초가 등록일의 월:일과 같은 레코드가 699건 모두라(원본 문제, `docs/datasets/parkingCongestion.md`) 시(`hour`)만 믿을 수 있고, 원본 값은 `raw_time` 에 그대로 둠. 같은 주차구역에 주차장아이디가 여러 개인 경우(P7·P5)도 원본 그대로.",
    rows: rows.length,
  });
}

// 3) 월별 주차 대수
{
  type R = { year: number; month: number; place: string; cars: number };
  const d = read<{ items: R[] }>("monthlyParking.json");
  const rows = d.items.map((r) => [r.year, r.month, r.place, r.cars]);
  writeFileSync(`${OUT}/monthly-parking.csv`, csv(["year", "month", "place", "cars"], rows));
  specs.push({
    file: "monthly-parking.csv",
    title: "한국체육산업개발주식회사_월별주차현황",
    portal: "https://www.data.go.kr/data/15131671/fileData.do",
    license: "이용허락범위 제한 없음",
    provider: "한국체육산업개발(주)",
    columns: "`year` · `month`(1 ~ 12) · `place`(주차장소, 원본 값) · `cars`(주차대수)",
    processing: "원본의 '01월' 같은 문자열 월을 숫자로 바꾸고 열 이름을 영문으로 바꿈. 값은 그대로.",
    rows: rows.length,
  });
}

// 4) 편의시설 좌표
{
  type R = { id: string; type: string; place: string; detail?: string; lat: number; lon: number };
  const d = read<{ items: R[] }>("facilities.json");
  const rows = d.items.map((r) => [r.id, r.type, r.place, r.detail ?? "", r.lat, r.lon]);
  writeFileSync(`${OUT}/facilities.csv`, csv(["id", "type", "place", "detail", "lat", "lon"], rows));
  specs.push({
    file: "facilities.csv",
    title: "서울올림픽기념국민체육진흥공단_올림픽공원 편의시설 정보",
    portal: "https://www.data.go.kr/data/15089799/fileData.do",
    license: "이용허락범위 제한 없음",
    provider: "서울올림픽기념국민체육진흥공단",
    columns: "`id`(순번) · `type`(구분: 화장실·음수대·쓰레기통 등) · `place`(위치) · `detail`(상세위치) · `lat`·`lon`(위도·경도, WGS84)",
    processing: "열 이름을 영문으로 바꾸고 위도·경도를 숫자로. 원본의 `비고` 열은 넣지 않음(2021-09-24 버전의 '코로나19로 사용불가' 등 현재 상태를 알 수 없는 비고 — `docs/datasets/facilities.md`).",
    rows: rows.length,
  });
}

const md = [
  "# 정제 데이터 공개(CSV)",
  "",
  "올팍메이트가 서비스에 쓰려고 정제한 데이터 가운데, 원본의 이용허락이 **'이용허락범위 제한 없음'** 인 것만 CSV 로 내놓았습니다(이용허락 대조: [docs/dataset-titles.md](../../docs/dataset-titles.md)). 다시 만들기: `npx tsx scripts/export-open-data.ts`.",
  "",
  "- 형식: UTF-8(BOM 포함 — 엑셀에서 한글이 깨지지 않게), 쉼표 구분, 첫 줄 열 이름.",
  "- 넣지 않은 것: KOPIS(오픈API 약관)·TMAP(서비스 약관)·서울시 도시데이터(별도 조건)에서 온 값이 섞인 파일, 개인정보를 가려야 하는 유실물 공고.",
  "- 2025 입출차 원본의 세 구역 10분 재차·시간별 입차 집계는 [data/validation](../validation/README.md)에 따로 있습니다.",
  "",
  "| 파일 | 행 | 원본 데이터(포털 등록 제목) | 제공 | 이용허락 |",
  "|---|---|---|---|---|",
  ...specs.map((s) => `| [${s.file}](${s.file}) | ${s.rows.toLocaleString()} | [${s.title}](${s.portal}) | ${s.provider} | ${s.license} |`),
  "",
  ...specs.flatMap((s) => [
    `## ${s.file}`,
    "",
    `- **원본**: ${s.title} — ${s.portal}`,
    `- **출처 표기**: 출처: ${s.provider}, ${s.title}(공공데이터포털), 가공: 올팍메이트`,
    `- **열**: ${s.columns}`,
    `- **가공 내용**: ${s.processing}`,
    "",
  ]),
];
mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/README.md`, md.join("\n"));
console.log(specs.map((s) => `${s.file} ${s.rows}행`).join("\n"));
