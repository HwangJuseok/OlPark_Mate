import "server-only";
import { fetchWithTimeout } from "./adapter";
import { PARK_LAT, PARK_LON, registerKma, type WeatherData, type WeatherDay } from "./weather";

/**
 * 기상청 단기예보 조회서비스 (data.go.kr 15084084)
 * 확인(상세페이지): 서비스 URL https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0,
 *   요청변수 ServiceKey, pageNo, numOfRows, dataType(XML/JSON), base_date, base_time, nx, ny / 결과 resultCode·baseDate·baseTime …
 *   개발계정 트래픽 10,000/일.
 * 단기예보(getVilageFcst) 자료구분코드(TMP·POP·PTY·SKY·TMN·TMX)는 기상청 활용가이드 코드표 기준.
 * 격자 좌표는 기상청 LCC 변환식으로 올림픽공원 좌표에서 계산.
 */
export function latLonToGrid(lat: number, lon: number) {
  const RE = 6371.00877, GRID = 5.0, SLAT1 = 30.0, SLAT2 = 60.0, OLON = 126.0, OLAT = 38.0, XO = 43, YO = 136;
  const D = Math.PI / 180;
  const re = RE / GRID;
  const s1 = SLAT1 * D, s2 = SLAT2 * D, olon = OLON * D, olat = OLAT * D;
  let sn = Math.tan(Math.PI * 0.25 + s2 * 0.5) / Math.tan(Math.PI * 0.25 + s1 * 0.5);
  sn = Math.log(Math.cos(s1) / Math.cos(s2)) / Math.log(sn);
  let sf = Math.tan(Math.PI * 0.25 + s1 * 0.5);
  sf = (Math.pow(sf, sn) * Math.cos(s1)) / sn;
  let ro = Math.tan(Math.PI * 0.25 + olat * 0.5);
  ro = (re * sf) / Math.pow(ro, sn);
  let ra = Math.tan(Math.PI * 0.25 + lat * D * 0.5);
  ra = (re * sf) / Math.pow(ra, sn);
  let theta = lon * D - olon;
  if (theta > Math.PI) theta -= 2 * Math.PI;
  if (theta < -Math.PI) theta += 2 * Math.PI;
  theta *= sn;
  return { nx: Math.floor(ra * Math.sin(theta) + XO + 0.5), ny: Math.floor(ro - ra * Math.cos(theta) + YO + 0.5) };
}

/** 가장 최근 발표시각 (02,05,08,11,14,17,20,23시 + 15분 여유) */
function baseDateTime(now = new Date(Date.now() + 9 * 3600e3)) {
  const t = new Date(now.getTime() - 15 * 60e3);
  let h = t.getUTCHours();
  const hours = [2, 5, 8, 11, 14, 17, 20, 23];
  let bh = [...hours].reverse().find((x) => x <= h);
  if (bh === undefined) {
    t.setUTCDate(t.getUTCDate() - 1);
    bh = 23;
  }
  h = bh;
  return { date: t.toISOString().slice(0, 10).replace(/-/g, ""), time: `${String(h).padStart(2, "0")}00` };
}

type Item = { category: string; fcstDate: string; fcstTime: string; fcstValue: string };

export async function fetchKma(): Promise<WeatherData> {
  const key = process.env.KMA_KEY || process.env.DATA_GO_KR_KEY;
  if (!key) throw new Error("no key");
  const { nx, ny } = latLonToGrid(PARK_LAT, PARK_LON);
  const b = baseDateTime();
  const qs = new URLSearchParams({ pageNo: "1", numOfRows: "1000", dataType: "JSON", base_date: b.date, base_time: b.time, nx: String(nx), ny: String(ny) });
  // data.go.kr 키는 이미 인코딩된 형태로 발급되는 경우가 있어 그대로 붙인다
  const url = `https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst?ServiceKey=${key.includes("%") ? key : encodeURIComponent(key)}&${qs}`;
  const j = await (await fetchWithTimeout(url, { revalidate: 1800, timeoutMs: 2500 })).json();
  if (j?.response?.header?.resultCode !== "00") throw new Error(`KMA ${j?.response?.header?.resultCode} ${j?.response?.header?.resultMsg}`);
  const items: Item[] = j.response.body.items.item;
  const byTime = new Map<string, Record<string, string>>();
  for (const it of items) {
    const k = `${it.fcstDate}${it.fcstTime}`;
    (byTime.get(k) ?? byTime.set(k, {}).get(k)!)[it.category] = it.fcstValue;
  }
  const sky = (v: Record<string, string>): WeatherDay["sky"] => {
    const pty = Number(v.PTY ?? 0);
    if (pty === 3) return "snow";
    if (pty > 0) return "rain";
    return Number(v.SKY ?? 1) === 1 ? "clear" : "cloudy";
  };
  const iso = (d: string, t: string) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T${t.slice(0, 2)}:00`;
  const hours = [...byTime.entries()].sort().map(([k, v]) => ({
    time: iso(k.slice(0, 8), k.slice(8)),
    temp: v.TMP !== undefined ? Number(v.TMP) : undefined,
    rainProb: v.POP !== undefined ? Number(v.POP) : undefined,
    rainMm: v.PCP && /[\d.]/.test(v.PCP) ? parseFloat(v.PCP) : 0,
    sky: sky(v),
  }));
  const dayMap = new Map<string, typeof hours>();
  hours.forEach((h) => (dayMap.get(h.time.slice(0, 10)) ?? dayMap.set(h.time.slice(0, 10), []).get(h.time.slice(0, 10))!).push(h));
  const days: WeatherDay[] = [...dayMap.entries()].map(([date, hs]) => {
    const temps = hs.map((h) => h.temp).filter((x): x is number => x !== undefined);
    const raw = items.filter((i) => i.fcstDate === date.replace(/-/g, ""));
    const tmn = raw.find((i) => i.category === "TMN")?.fcstValue;
    const tmx = raw.find((i) => i.category === "TMX")?.fcstValue;
    const skies = hs.map((h) => h.sky);
    return {
      date,
      tMin: tmn ? Number(tmn) : Math.min(...temps),
      tMax: tmx ? Number(tmx) : Math.max(...temps),
      rainProb: Math.max(0, ...hs.map((h) => h.rainProb ?? 0)),
      sky: skies.includes("snow") ? "snow" : skies.includes("rain") ? "rain" : skies.filter((s) => s === "clear").length > skies.length / 2 ? "clear" : "cloudy",
    };
  });
  const nowKey = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 13);
  const cur = hours.find((h) => h.time.slice(0, 13) >= nowKey) ?? hours[0];
  return { now: { temp: cur?.temp, sky: cur?.sky ?? "cloudy" }, days, hours };
}

registerKma(async () => {
  if (!process.env.KMA_KEY && !process.env.DATA_GO_KR_KEY) return null;
  return { data: await fetchKma(), key: "kmaForecast" };
});
