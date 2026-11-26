import { createAdapter } from "../adapter";
import { fetchKcisa, type KcisaRecord } from "../kcisa";
import { datasetInfo } from "../registry";
import type { LinkedHour } from "../types";

/**
 * 차량입출차·공연·날씨 연계 데이터 — api.kcisa.kr/openapi/API_CPM_009/request
 * 출력 필드(확인): TITLE, URL, LOCAL_ID, ISSUED_DATE, DESCRIPTION, COLLECTED_DATE, REG_DT
 * DESCRIPTION 안의 세부 항목(일자/시간대/차량대수/기온/습도/풍향…) 형식은 미확인 → "키:값" 패턴을 관대하게 파싱.
 */
function pick(desc: string, ...labels: string[]) {
  for (const l of labels) {
    const m = desc.match(new RegExp(`${l}\\s*[:=]\\s*([^,;|\\n]+)`));
    if (m) return m[1].trim();
  }
  return undefined;
}

export function parseLinked(r: KcisaRecord): LinkedHour | null {
  const d = r.DESCRIPTION ?? "";
  const date = (pick(d, "일자", "날짜", "date") ?? r.ISSUED_DATE ?? "").replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3").slice(0, 10);
  const hour = Number(pick(d, "시간대", "시간", "hour"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(hour)) return null;
  const n = (v?: string) => (v === undefined ? undefined : Number(v.replace(/[^\d.-]/g, "")));
  return {
    date,
    hour,
    carsIn: n(pick(d, "입차", "입차대수")),
    carsOut: n(pick(d, "출차", "출차대수")),
    eventTitle: pick(d, "공연명", "공연"),
    tempC: n(pick(d, "기온")),
    rainMm: n(pick(d, "강수량", "강수")),
    humidity: n(pick(d, "습도")),
  };
}

export const linked = createAdapter<KcisaRecord[], LinkedHour>({
  key: "linked",
  ttl: 86400,
  fetchLive: () => fetchKcisa(datasetInfo("linked").endpoint!, { numOfRows: 1000 }),
  normalize: (raw) => raw.map(parseLinked).filter((x): x is LinkedHour => !!x),
});
