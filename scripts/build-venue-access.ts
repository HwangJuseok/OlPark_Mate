/**
 * 역에서 공연장까지 — 공연장 좌표·근처 역 엘리베이터/리프트·도보 경로·공연 끝나는 시간대 지하철 혼잡도를 미리 계산해 저장
 * → data/processed/venueAccess.json (화면·출차 예보는 이 파일만 읽는다 → 실행 중 TMAP 호출 없음)
 *
 * 입력(모두 2026-11-29 실제 호출로 필드 확인):
 *  - 역 좌표: data/raw/subway-stations.csv (서울시 지하철역 GEOM 역사마스터: 역한글명칭, 호선명칭, 환승역X좌표(경도), 환승역Y좌표(위도))
 *  - 엘리베이터: 서울시 tbTraficElvtr (552곳) · 출입구 리프트: tbTraficEntrcLft (83곳) — NODE_WKT "POINT(경도 위도)", SBWY_STN_NM  [SEOUL_OPEN_API_KEY]
 *  - 공연장 좌표: TMAP POI 통합검색 /tmap/pois (name, noorLat/noorLon = 시설 위치)  [TMAP_APP_KEY]
 *  - 도보 경로: TMAP 보행자 경로 /tmap/routes/pedestrian (totalDistance m, totalTime 초). searchOption 0 = 추천, 30 = 최단거리+계단 제외
 *  - 지하철 혼잡도: SK 지오비전 퍼즐 /puzzle/subway/congestion/stat/train/stations/{code}?dow=&hh= (10분 단위 열차 혼잡도 %, 방향별)
 * 사용: npx tsx --env-file=.env scripts/build-venue-access.ts [--puzzle=0] [--transit=0] [--routes]
 *   ⚠ SK 한도: 지오비전 퍼즐(지하철 혼잡도) 한 달 10회. 기본은 아무 SK 호출도 하지 않는다
 *   저장본에 있는 것은 다시 부르지 않는다. 혼잡도는 실행마다 --puzzle 횟수만큼 빈 칸을 채운다(한도가 작은 상품)
 *   2026-12-01(F-14, D-082): 공연장마다 가까운 3개 역만 두던 것을 공원 둘레 5개 역 모두로 넓혔다(몽촌토성역·한성백제역이 모든 공연장에 나오게).
 *   이미 있는 역→공연장 쌍은 그대로 두고 빠진 쌍만 TMAP 보행자 경로를 부른다(쌍마다 일반 1회 + 계단 없는 길 1회). 실제 호출 수를 끝에 출력한다.
 *   엘리베이터·리프트 위치도 저장본에 5개 역이 모두 있으면 다시 받지 않는다(--access 로 다시)
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const TMAP = process.env.TMAP_APP_KEY;
const SEOUL = process.env.SEOUL_OPEN_API_KEY;
if (!TMAP || !SEOUL) throw new Error("TMAP_APP_KEY·SEOUL_OPEN_API_KEY 필요");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const PARK = { lat: 37.51895, lon: 127.12388 };
const km = (
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
) => {
  const r = Math.PI / 180;
  return (
    6371 *
    Math.hypot(
      (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r),
      (b.lat - a.lat) * r,
    )
  );
};

// 공연장 → TMAP 검색어(결과 이름에 공백을 뺀 검색어가 들어 있고 '주차장'이 아닌 첫 결과)
const VENUE_Q: Record<string, string> = {
  kspodome: "KSPO DOME",
  arena: "티켓링크 라이브 아레나",
  olympichall: "올림픽홀",
  muselive: "올림픽홀 뮤즈라이브",
  woori: "우리금융아트홀",
  lawn88: "88잔디마당",
  waterstage: "88호수 수변무대",
};
// 공원 둘레 역(역 좌표 CSV 이름 그대로) → 혼잡도 퍼즐 역 코드(퍼즐 메타 /puzzle/subway/meta/stations 로 확인)
const STATIONS = [
  {
    name: "올림픽공원",
    csv: "올림픽공원(한국체대)",
    puzzle: [
      { line: "5", code: "P550" },
      { line: "9", code: "936" },
    ],
  },
  {
    name: "몽촌토성",
    csv: "몽촌토성(평화의문)",
    puzzle: [{ line: "8", code: "813" }],
  },
  { name: "한성백제", csv: "한성백제", puzzle: [{ line: "9", code: "935" }] },
  { name: "둔촌오륜", csv: "둔촌오륜", puzzle: [{ line: "9", code: "937" }] },
  { name: "방이", csv: "방이", puzzle: [{ line: "5", code: "P551" }] },
];

async function tmapGet(path: string) {
  const r = await fetch(`https://apis.openapi.sk.com${path}`, {
    headers: { appKey: TMAP!, Accept: "application/json" },
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error(`${path.split("?")[0]} HTTP ${r.status}`);
  return r.json();
}
let walkCalls = 0; // 이번 실행의 TMAP 보행자 경로 실제 호출 수
async function walk(
  from: { lat: number; lon: number },
  to: { lat: number; lon: number },
  searchOption: 0 | 30,
) {
  walkCalls++;
  const r = await fetch(
    "https://apis.openapi.sk.com/tmap/routes/pedestrian?version=1",
    {
      method: "POST",
      headers: {
        appKey: TMAP!,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        startX: from.lon,
        startY: from.lat,
        endX: to.lon,
        endY: to.lat,
        startName: "출발",
        endName: "도착",
        reqCoordType: "WGS84GEO",
        resCoordType: "WGS84GEO",
        searchOption,
      }),
      signal: AbortSignal.timeout(20000),
    },
  );
  if (!r.ok) return null;
  const j = await r.json();
  const p = j?.features?.[0]?.properties;
  return p
    ? {
        distanceM: Number(p.totalDistance),
        timeMin: Math.max(1, Math.round(Number(p.totalTime) / 60)),
      }
    : null;
}
async function seoulPoints(svc: string) {
  const r = await fetch(
    `http://openapi.seoul.go.kr:8088/${encodeURIComponent(SEOUL!)}/json/${svc}/1/1000/`,
    { signal: AbortSignal.timeout(30000) },
  );
  const rows = ((await r.json())?.[svc]?.row ?? []) as Record<string, string>[];
  return rows
    .map((x) => {
      const m = String(x.NODE_WKT).match(/POINT\(([\d.]+) ([\d.]+)\)/);
      return m
        ? { station: String(x.SBWY_STN_NM), lon: +m[1], lat: +m[2] }
        : null;
    })
    .filter((x): x is { station: string; lon: number; lat: number } => !!x);
}

async function main() {
  // 1) 역 좌표
  const csv = readFileSync("data/raw/subway-stations.csv", "utf8")
    .replace(/^﻿/, "")
    .trim()
    .split(/\r?\n/);
  const head = csv[0].split(",");
  const iN = head.indexOf("역한글명칭"),
    iL = head.indexOf("호선명칭"),
    iX = head.indexOf("환승역X좌표"),
    iY = head.indexOf("환승역Y좌표");
  if ([iN, iL, iX, iY].some((i) => i < 0))
    throw new Error(`역 CSV 헤더 확인: ${head.join(",")}`);
  const rows = csv.slice(1).map((l) => l.split(","));
  const stations = STATIONS.map((s) => {
    const hit = rows.filter((r) => r[iN] === s.csv);
    if (!hit.length) throw new Error(`역 좌표 없음: ${s.csv}`);
    const lat = hit.reduce((a, r) => a + +r[iY], 0) / hit.length;
    const lon = hit.reduce((a, r) => a + +r[iX], 0) / hit.length;
    return { ...s, lat, lon, lines: s.puzzle.map((p) => p.line).join("·") };
  });

  // 이미 만든 저장본이 있으면 그대로 쓰고 빠진 것만 채운다 — SK API 는 무료 한도가 작다(하루·한 달 10번 수준인 상품이 있음)
  const OUT = "data/processed/venueAccess.json";
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
  const arg = (n: string, d: number) =>
    Number(
      process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1] ?? d,
    );
  const redoRoutes = process.argv.includes("--routes");
  let puzzleBudget = arg("puzzle", 0); // 혼잡도: 기본 0 — 무료 한도가 한 달 10회(2026-11 에 121회 써서 초과, D-051). 쓸 때만 --puzzle=N // 혼잡도: 이번 실행에서 부를 최대 횟수(나머지는 다음 실행에)
  let transitBudget = arg("transit", 0); // 대중교통: 기본 0 — 일부러 --transit=3 처럼 줄 때만

  // 2) 엘리베이터·리프트(공원 둘레 역만) — 서울시 API(한도 넉넉)
  type Acc = { station: string; elevators: { lat: number; lon: number }[]; lifts: { lat: number; lon: number }[] };
  const prevAccess = (Array.isArray(prev.access) ? prev.access : Object.values(prev.access ?? {})) as Acc[];
  let access: Acc[];
  if (!process.argv.includes("--access") && stations.every((s) => prevAccess.some((a) => a.station === s.name))) {
    access = stations.map((s) => prevAccess.find((a) => a.station === s.name)!); // 저장본 그대로(서울시 API 를 다시 부르지 않음)
  } else {
    const [elev, lift] = await Promise.all([
      seoulPoints("tbTraficElvtr"),
      seoulPoints("tbTraficEntrcLft"),
    ]);
    access = stations.map((s) => ({
      station: s.name,
      elevators: elev
        .filter((e) => e.station.startsWith(s.name))
        .map(({ lat, lon }) => ({ lat, lon })),
      lifts: lift
        .filter((e) => e.station.startsWith(s.name))
        .map(({ lat, lon }) => ({ lat, lon })),
    }));
  }

  // 3·4) 공연장 좌표(TMAP POI) + 도보 경로 — 저장본에 있으면 건너뜀(--routes 로 다시)
  const venues: Record<
    string,
    { poiName: string; lat: number; lon: number; routes: unknown[] }
  > = redoRoutes ? {} : (prev.venues ?? {});
  type Route = { station: string; lines: string; distanceM: number; timeMin: number; stepFree?: { distanceM: number; timeMin: number; via: "elevator" | "lift"; from: { lat: number; lon: number } } };
  for (const [id, q] of Object.entries(VENUE_Q)) {
    let v = venues[id] as { poiName: string; lat: number; lon: number; routes: Route[] } | undefined;
    if (!v) {
      const j = await tmapGet(
        `/tmap/pois?version=1&searchKeyword=${encodeURIComponent(q)}&count=5&resCoordType=WGS84GEO&centerLat=${PARK.lat}&centerLon=${PARK.lon}&radius=3`,
      );
      const want = q.replace(/s/g, "");
      const poi = (j?.searchPoiInfo?.pois?.poi ?? []).find(
        (p: { name: string }) =>
          p.name.replace(/s/g, "").includes(want) && !/주차장/.test(p.name),
      );
      if (!poi) throw new Error(`TMAP 에서 ${q} 못 찾음`);
      v = { poiName: poi.name, lat: +poi.noorLat, lon: +poi.noorLon, routes: [] };
      if (km(v, PARK) > 1.5) throw new Error(`${q} 좌표가 공원 밖: ${poi.name}`);
      await sleep(300);
    }
    const at = { lat: v.lat, lon: v.lon };
    // 공원 둘레 역(직선 2km 안)마다 — 역 중심에서 추천 경로, 공연장에 가장 가까운 엘리베이터(없으면 리프트)에서 계단 없는 경로.
    // 이미 있는 역은 다시 부르지 않는다
    const have = new Set(v.routes.map((r) => r.station));
    let added = 0;
    for (const s of stations) {
      if (have.has(s.name) || km(s, at) > 2) continue;
      const normal = await walk(s, at, 0);
      await sleep(350);
      const acc = access.find((x) => x.station === s.name)!;
      const pts = [
        ...acc.elevators.map((p) => ({ ...p, via: "elevator" as const })),
        ...acc.lifts.map((p) => ({ ...p, via: "lift" as const })),
      ];
      const near = pts.sort((p, q2) => km(p, at) - km(q2, at))[0];
      const step = near ? await walk(near, at, 30) : null;
      if (near) await sleep(350);
      if (!normal) {
        console.log("경로 응답 없음(다음 실행에서 다시)", id, s.name);
        continue;
      }
      v.routes.push({
        station: s.name,
        lines: s.lines,
        ...normal,
        stepFree:
          step && near
            ? { ...step, via: near.via, from: { lat: near.lat, lon: near.lon } }
            : undefined,
      });
      added++;
    }
    v.routes.sort((x, y) => x.timeMin - y.timeMin); // 도보 시간 순(같으면 먼저 있던 역이 앞)
    venues[id] = v;
    console.log(id, v.poiName, `역 ${v.routes.length}곳(이번에 추가 ${added})`);
  }
  console.log(`TMAP 보행자 경로 실제 호출 ${walkCalls}회`);

  // 5) 공연 끝나는 시간대(20~23시) 열차 혼잡도(통계): 역·요일·시각별, 방향마다 10분 값 평균 중 가장 붐비는 방향
  //    빠진 칸만, 이번 실행 한도(--puzzle=N)까지. 우선순위: 올림픽공원(5·9) → 몽촌토성(8) · 주말 → 금 → 평일 · 22시 → 21 → 23 → 20
  type Cong = Record<
    string,
    {
      station: string;
      line: string;
      byDow: Record<string, Record<string, number>>;
    }
  >;
  const congestion: Cong = prev.congestion ?? {};
  const want: {
    code: string;
    station: string;
    line: string;
    dow: string;
    hh: string;
  }[] = [];
  for (const s of stations.filter((x) =>
    ["올림픽공원", "몽촌토성"].includes(x.name),
  ))
    for (const p of s.puzzle)
      for (const dow of ["SAT", "SUN", "FRI", "THU", "WED", "TUE", "MON"])
        for (const hh of ["22", "21", "23", "20"])
          want.push({ code: p.code, station: s.name, line: p.line, dow, hh });
  want.sort(
    (a, b) =>
      ["SAT", "SUN", "FRI"].indexOf(b.dow) -
        ["SAT", "SUN", "FRI"].indexOf(a.dow) ||
      ["22", "21", "23", "20"].indexOf(a.hh) -
        ["22", "21", "23", "20"].indexOf(b.hh),
  );
  for (const w of want) {
    const c = (congestion[w.code] ??= {
      station: w.station,
      line: w.line,
      byDow: {},
    });
    if (c.byDow[w.dow]?.[w.hh] !== undefined) continue;
    if (puzzleBudget-- <= 0) break;
    const r = await fetch(
      `https://apis.openapi.sk.com/puzzle/subway/congestion/stat/train/stations/${w.code}?dow=${w.dow}&hh=${w.hh}`,
      {
        headers: { appKey: TMAP!, Accept: "application/json" },
        signal: AbortSignal.timeout(20000),
      },
    );
    if (r.status === 429 || r.status === 403) {
      console.log(`혼잡도 한도 도달(HTTP ${r.status}) — 다음에 이어서`);
      break;
    }
    const j = r.ok ? await r.json() : null;
    const dirs = (j?.contents?.stat ?? []) as {
      data: { congestionTrain: number }[];
    }[];
    const avgs = dirs.map(
      (d) =>
        d.data.reduce((a, x) => a + x.congestionTrain, 0) /
        Math.max(1, d.data.length),
    );
    if (avgs.length)
      (c.byDow[w.dow] ??= {})[w.hh] = Math.round(Math.max(...avgs));
    else
      console.log(
        "혼잡도 응답 없음",
        w.code,
        w.dow,
        w.hh,
        r.status,
        JSON.stringify(j?.error ?? j?.status ?? {}),
      );
    await sleep(300);
  }
  const filled = Object.values(congestion).reduce(
    (a, c) =>
      a + Object.values(c.byDow).reduce((b, h) => b + Object.keys(h).length, 0),
    0,
  );
  console.log(`혼잡도 ${filled}/${want.length}칸`);

  // 6) 집까지 대중교통(주요 목적지, 올림픽공원역 출발) — 한도가 작아 저장본에 없는 목적지만, --transit=N 일 때만
  const DEST = [
    { name: "서울역", csv: "서울역" },
    { name: "강남", csv: "강남" },
    { name: "홍대입구", csv: "홍대입구" },
    { name: "잠실", csv: "잠실(송파구청)" },
    { name: "수서", csv: "수서" },
    { name: "건대입구", csv: "건대입구" },
    { name: "왕십리", csv: "왕십리(성동구청)" },
    { name: "사당", csv: "사당" },
    { name: "여의도", csv: "여의도" },
  ];
  const transit: Record<string, unknown> = prev.transit ?? {};
  const from = stations[0];
  for (const d of DEST) {
    if (transit[d.name] || transitBudget-- <= 0) continue;
    const hit = rows.filter((r) => r[iN] === d.csv);
    if (!hit.length) {
      console.log("목적지 좌표 없음", d.csv);
      continue;
    }
    const to = { lat: +hit[0][iY], lon: +hit[0][iX] };
    const r = await fetch("https://apis.openapi.sk.com/transit/routes", {
      method: "POST",
      headers: {
        appKey: TMAP!,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        startX: String(from.lon),
        startY: String(from.lat),
        endX: String(to.lon),
        endY: String(to.lat),
        count: 1,
        lang: 0,
        format: "json",
      }),
      signal: AbortSignal.timeout(20000),
    });
    const j = r.ok ? await r.json() : null;
    const it = j?.metaData?.plan?.itineraries?.[0];
    if (!it) {
      console.log("대중교통 응답 없음", d.name, r.status);
      continue;
    }
    const legs = (it.legs ?? []) as {
      mode: string;
      sectionTime: number;
      route?: string;
      start?: { name: string };
      end?: { name: string };
    }[];
    transit[d.name] = {
      minutes: Math.round(Number(it.totalTime) / 60),
      fare: it.fare?.regular?.totalFare,
      transfers: it.transferCount,
      legs: legs.map((l) => ({
        mode: l.mode,
        minutes: Math.round(l.sectionTime / 60),
        route: l.route,
        from: l.start?.name,
        to: l.end?.name,
      })),
      fetchedAt: new Date().toISOString().slice(0, 10),
    };
    console.log(
      "대중교통",
      d.name,
      JSON.stringify(transit[d.name]).slice(0, 300),
    );
    await sleep(300);
  }

  writeFileSync(
    OUT,
    JSON.stringify(
      {
        note: "scripts/build-venue-access.ts — TMAP POI·보행자 경로·대중교통, 서울시 엘리베이터·리프트 위치, SK 지오비전 퍼즐 지하철 혼잡도(통계)",
        generatedAt: new Date().toISOString(),
        stations: stations.map(({ name, lines, lat, lon }) => ({
          name,
          lines,
          lat,
          lon,
        })),
        access,
        venues,
        congestion,
        transit,
      },
      null,
      1,
    ),
  );
  console.log("→", OUT);
}
void main();
