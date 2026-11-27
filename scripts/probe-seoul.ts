/**
 * 서울시 API 실제 응답 확인 (키 값은 출력에서 가림) — npx tsx --env-file=.env scripts/probe-seoul.ts
 *  - 실시간 도시데이터 citydata (SEOUL_OPEN_API_KEY) — 올림픽공원
 *  - 지하철 실시간 도착 realtimeStationArrival (SEOUL_SUBWAY_API_KEY) — 올림픽공원·몽촌토성·한성백제
 */
import { redact } from "./lib/redact";

async function get(url: string) {
  const t = Date.now();
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  const text = await r.text();
  return { status: r.status, ms: Date.now() - t, text };
}

function keys(o: unknown, depth = 0): string {
  if (Array.isArray(o)) return `[${o.length}] ${o.length ? keys(o[0], depth) : ""}`;
  if (o && typeof o === "object") {
    if (depth > 2) return "{…}";
    return `{ ${Object.entries(o)
      .map(([k, v]) => (v && typeof v === "object" ? `${k}: ${keys(v, depth + 1)}` : k))
      .join(", ")} }`;
  }
  return "";
}

async function main() {
  const ck = process.env.SEOUL_OPEN_API_KEY;
  const sk = process.env.SEOUL_SUBWAY_API_KEY;
  if (ck) {
    const r = await get(`http://openapi.seoul.go.kr:8088/${encodeURIComponent(ck)}/json/citydata/1/5/${encodeURIComponent("올림픽공원")}`);
    console.log(`citydata ${r.status} ${r.ms}ms`);
    try {
      const j = JSON.parse(r.text);
      console.log(redact(keys(j)).slice(0, 3000));
      const p = j?.CITYDATA?.LIVE_PPLTN_STTS?.[0];
      if (p) console.log(JSON.stringify({ AREA_NM: p.AREA_NM, AREA_CONGEST_LVL: p.AREA_CONGEST_LVL, AREA_PPLTN_MIN: p.AREA_PPLTN_MIN, AREA_PPLTN_MAX: p.AREA_PPLTN_MAX, PPLTN_TIME: p.PPLTN_TIME, FCST0: p.FCST_PPLTN?.[0] }));
      else console.log(redact(r.text.slice(0, 500)));
    } catch {
      console.log(redact(r.text.slice(0, 500)));
    }
  }
  if (sk) {
    for (const st of ["올림픽공원", "몽촌토성", "한성백제"]) {
      const r = await get(`http://swopenapi.seoul.go.kr/api/subway/${encodeURIComponent(sk)}/json/realtimeStationArrival/0/8/${encodeURIComponent(st)}`);
      console.log(`\nsubway ${st} ${r.status} ${r.ms}ms`);
      try {
        const j = JSON.parse(r.text);
        console.log(redact(keys(j)).slice(0, 1500));
        const l = j?.realtimeArrivalList ?? [];
        console.log(JSON.stringify(l.slice(0, 3).map((x: Record<string, string>) => ({ subwayId: x.subwayId, trainLineNm: x.trainLineNm, updnLine: x.updnLine, arvlMsg2: x.arvlMsg2, arvlMsg3: x.arvlMsg3, barvlDt: x.barvlDt, recptnDt: x.recptnDt }))));
        if (!l.length) console.log(redact(r.text.slice(0, 400)));
      } catch {
        console.log(redact(r.text.slice(0, 400)));
      }
    }
  }
}
void main();
