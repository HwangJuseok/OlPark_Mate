/**
 * 구청 주차장정보(공공데이터포털 파일, 전국주차장정보표준데이터 형식) → data/processed/parkingFiles.json
 * 서울시 공영주차장 API(GetParkInfo)는 구영 주차장 대부분이 좌표 0 이라, 좌표가 있는 구 파일로 거리를 채운다.
 *   - 입력: data/raw/parking-*.csv (UTF-8, BOM 있음). 지금: 서울특별시_송파구_주차장정보.csv(21곳, 2026-04-23)·서울특별시_강동구_주차장정보.csv(20곳, 2026-04-17)
 *   - 헤더(실제 파일 그대로): 주차장관리번호, 주차장명, 주차장유형(노상/노외/부설), 소재지도로명주소, 소재지지번주소, 주차구획수,
 *     평일운영시작시각·종료시각, 토요일운영시작시각·종료시각, 요금정보(유료/무료), 주차기본시간, 주차기본요금, 전화번호, 위도, 경도, 데이터기준일자
 * 사용: npx tsx scripts/process-parking-files.ts            (data/raw CSV)
 *       npx tsx --env-file=.env scripts/process-parking-files.ts --api   (전국주차장정보표준데이터 API, 실패하면 CSV)
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

/**
 * --api: 전국주차장정보표준데이터 API(tn_pubr_prkplce_info_api, DATA_GO_KR_KEY)로 받아 CSV 대신 쓴다(월간 자동 갱신용).
 *   2026-11-29 확인: insttCode 3230000(송파구) 21곳·3240000(강동구) 20곳 — 구청 파일과 같은 내용·기준일. insttNm 으로 거르면 서버 오류.
 *   응답 필드 → 파일 열 이름: 아래 API_COLS. 실패하면 그 구는 CSV 를 그대로 쓴다.
 */
const API_GU: Record<string, string> = {
  "parking-songpa.csv": "3230000",
  "parking-gangdong.csv": "3240000",
};
const API_COLS: Record<string, string> = {
  주차장관리번호: "prkplceNo",
  주차장명: "prkplceNm",
  주차장유형: "prkplceType",
  소재지도로명주소: "rdnmadr",
  소재지지번주소: "lnmadr",
  주차구획수: "prkcmprt",
  평일운영시작시각: "weekdayOperOpenHhmm",
  평일운영종료시각: "weekdayOperColseHhmm",
  토요일운영시작시각: "satOperOperOpenHhmm",
  토요일운영종료시각: "satOperCloseHhmm",
  요금정보: "parkingchrgeInfo",
  주차기본시간: "basicTime",
  주차기본요금: "basicCharge",
  전화번호: "phoneNumber",
  위도: "latitude",
  경도: "longitude",
  데이터기준일자: "referenceDate",
  장애인전용주차구역보유여부: "pwdbsPpkZoneYn",
};
async function fromApi(code: string): Promise<string[][] | null> {
  const key = process.env.DATA_GO_KR_KEY;
  if (!key) return null;
  try {
    const r = await fetch(
      `https://api.data.go.kr/openapi/tn_pubr_prkplce_info_api?serviceKey=${encodeURIComponent(key)}&type=json&numOfRows=1000&pageNo=1&insttCode=${code}`,
      { signal: AbortSignal.timeout(60000) },
    );
    const j = await r.json();
    const it = (j?.body?.items?.item ?? []) as Record<string, string>[];
    if (j?.header?.resultCode !== "00" || !it.length) return null;
    const head = Object.keys(API_COLS);
    return [
      head,
      ...it.map((x) => head.map((h) => String(x[API_COLS[h]] ?? ""))),
    ];
  } catch {
    return null;
  }
}

async function main() {
  const useApi = process.argv.includes("--api");
  const files = readdirSync("data/raw").filter((f) =>
    /^parking-.+\.csv$/.test(f),
  );
  const items: Record<string, unknown>[] = [];
  const sources: {
    file: string;
    rows: number;
    baseDate?: string;
    via?: string;
  }[] = [];
  for (const f of files) {
    const api = useApi && API_GU[f] ? await fromApi(API_GU[f]) : null;
    const [head, ...rows] =
      api ?? parseCsv(readFileSync(`data/raw/${f}`, "utf8").replace(/^﻿/, ""));
    const ix = (n: string) => {
      const i = head.indexOf(n);
      if (i < 0) throw new Error(`${f}: '${n}' 열 없음`);
      return i;
    };
    const C = {
      id: ix("주차장관리번호"),
      name: ix("주차장명"),
      kind: ix("주차장유형"),
      road: ix("소재지도로명주소"),
      jibun: ix("소재지지번주소"),
      total: ix("주차구획수"),
      wdS: ix("평일운영시작시각"),
      wdE: ix("평일운영종료시각"),
      satS: ix("토요일운영시작시각"),
      satE: ix("토요일운영종료시각"),
      fee: ix("요금정보"),
      baseMin: ix("주차기본시간"),
      baseWon: ix("주차기본요금"),
      tel: ix("전화번호"),
      lat: ix("위도"),
      lon: ix("경도"),
      date: ix("데이터기준일자"),
      disabled: ix("장애인전용주차구역보유여부"),
    };
    let base: string | undefined;
    for (const r of rows) {
      const lat = Number(r[C.lat]);
      const lon = Number(r[C.lon]);
      if (!(lat > 0 && lon > 0)) continue;
      const time = (s: string, e: string) =>
        s && e && !(s === "00:00" && e === "00:00")
          ? `${s}~${e === "23:59" ? "24:00" : e}`
          : undefined;
      base = r[C.date] || base;
      items.push({
        id: `${r[C.id]}-${r[C.name]}`, // 관리번호가 겹치는 행이 있다(강남구 파일 122-3-000002 등)
        name: r[C.name].trim(),
        kind: r[C.kind].trim(),
        addr: (r[C.jibun] || r[C.road]).replace(/^서울특별시\s*/, "").trim(),
        total: Number(r[C.total]) || 0,
        lat,
        lon,
        paid: r[C.fee].trim() !== "무료",
        feeWon: Number(r[C.baseWon]) || undefined,
        feeMin: Number(r[C.baseMin]) || undefined,
        weekday: time(r[C.wdS], r[C.wdE]),
        weekend: time(r[C.satS], r[C.satE]),
        tel: r[C.tel].trim() || undefined,
        // 장애인 전용 주차구역 보유(Y/N). 송파·강동 41곳 중 36곳 Y
        disabled:
          r[C.disabled].trim() === "Y"
            ? true
            : r[C.disabled].trim() === "N"
              ? false
              : undefined,
      });
    }
    sources.push({
      file: f,
      rows: rows.length,
      baseDate: base,
      via: api ? "api" : "csv",
    });
  }
  writeFileSync(
    "data/processed/parkingFiles.json",
    JSON.stringify(
      {
        note: "구청 주차장정보 파일(공공데이터포털) — scripts/process-parking-files.ts",
        sources,
        items,
      },
      null,
      1,
    ),
  );
  console.log(sources, "items", items.length);
}
void main();
