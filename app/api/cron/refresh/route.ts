import { NextResponse } from "next/server";
import { datasetStatuses } from "@/lib/data/status";
import { loadWeather } from "@/lib/data/weather";

/**
 * Vercel Cron (vercel.json, 매일 05:00 KST) — 실시간 API 캐시 예열 + 연결 상태 점검.
 * 파일데이터 재다운로드·가공은 읽기 전용 FS 인 Vercel 대신 GitHub Actions(.github/workflows/refresh-data.yml)에서 수행.
 */
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const [statuses, weather] = await Promise.all([datasetStatuses(), loadWeather()]);
  return NextResponse.json({
    ok: true,
    at: new Date().toISOString(),
    weather: weather?.source.key ?? null,
    datasets: statuses.map((s) => ({ key: s.info.key, mode: s.mode, count: s.count })),
  });
}
