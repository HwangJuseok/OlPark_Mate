import "server-only";
import { fetchWithTimeout } from "./adapter";
import { datasetInfo } from "./registry";
import type { SourceMeta } from "./types";

/** 올림픽공원 좌표 (WGS84) */
export const PARK_LAT = 37.5207;
export const PARK_LON = 127.1214;

export interface WeatherDay {
  date: string;
  tMin?: number;
  tMax?: number;
  rainProb?: number; // %
  sky: "clear" | "cloudy" | "rain" | "snow";
}
export interface WeatherHour {
  time: string; // YYYY-MM-DDTHH:00
  temp?: number;
  rainProb?: number;
  rainMm?: number;
  sky: WeatherDay["sky"];
}
export interface WeatherData {
  now?: { temp?: number; sky: WeatherDay["sky"]; windKmh?: number };
  days: WeatherDay[];
  hours: WeatherHour[];
}

// WMO weather code → 단순 하늘 상태
function wmo(code?: number): WeatherDay["sky"] {
  if (code === undefined) return "cloudy";
  if (code <= 1) return "clear";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
  if (code >= 51) return "rain";
  return "cloudy";
}

let memo: { at: number; data: WeatherData; source: SourceMeta } | null = null;

async function fromOpenMeteo(): Promise<WeatherData> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${PARK_LAT}&longitude=${PARK_LON}` +
    "&current=temperature_2m,weather_code,wind_speed_10m" +
    "&hourly=temperature_2m,precipitation_probability,precipitation,weather_code" +
    "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code" +
    "&timezone=Asia%2FSeoul&forecast_days=7";
  const j = await (
    await fetchWithTimeout(url, { revalidate: 1800, timeoutMs: 6000 })
  ).json();
  return {
    now: {
      temp: j.current?.temperature_2m,
      sky: wmo(j.current?.weather_code),
      windKmh: j.current?.wind_speed_10m,
    },
    days: (j.daily?.time ?? []).map((d: string, i: number) => ({
      date: d,
      tMin: j.daily.temperature_2m_min[i],
      tMax: j.daily.temperature_2m_max[i],
      rainProb: j.daily.precipitation_probability_max[i],
      sky: wmo(j.daily.weather_code[i]),
    })),
    hours: (j.hourly?.time ?? []).map((t: string, i: number) => ({
      time: t,
      temp: j.hourly.temperature_2m[i],
      rainProb: j.hourly.precipitation_probability[i],
      rainMm: j.hourly.precipitation[i],
      sky: wmo(j.hourly.weather_code[i]),
    })),
  };
}

export type WeatherProvider = () => Promise<{
  data: WeatherData;
  key: string;
} | null>;
/** 기상청 단기예보 공급자 (9단계에서 등록) */
let kmaProvider: WeatherProvider | null = null;
export function registerKma(p: WeatherProvider) {
  kmaProvider = p;
}

export async function loadWeather(): Promise<{
  data: WeatherData;
  source: SourceMeta;
} | null> {
  if (memo && Date.now() - memo.at < 30 * 60 * 1000) return memo;
  // 평가·재현용: 실시간 대신 고정해 둔 예보(eval/chat/weather.json)
  if (process.env.OLPARK_OFFLINE === "1") {
    try {
      const { readFile } = await import("node:fs/promises");
      const snap = JSON.parse(
        await readFile(`${process.cwd()}/eval/chat/weather.json`, "utf8"),
      ) as { data: WeatherData; source: SourceMeta };
      return { data: snap.data, source: { ...snap.source, mode: "file" } };
    } catch {
      return null;
    }
  }
  await import("./kma"); // 기상청 공급자 등록 (키 있을 때만 사용)
  const now = new Date().toISOString();
  try {
    const k = kmaProvider ? await kmaProvider() : null;
    if (k) {
      const info = datasetInfo(k.key);
      memo = {
        at: Date.now(),
        data: k.data,
        source: {
          key: info.key,
          dataset: info.nameKo,
          provider: info.provider,
          url: info.url,
          fetchedAt: now,
          mode: "live",
        },
      };
      return memo;
    }
  } catch {
    /* fall through */
  }
  try {
    const data = await fromOpenMeteo();
    const info = datasetInfo("openMeteo");
    memo = {
      at: Date.now(),
      data,
      source: {
        key: info.key,
        dataset: info.nameKo,
        provider: info.provider,
        url: info.url,
        fetchedAt: now,
        mode: "live",
      },
    };
    return memo;
  } catch {
    return null;
  }
}
