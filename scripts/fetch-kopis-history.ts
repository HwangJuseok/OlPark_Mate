/**
 * 출차 모델 입력용 KOPIS 공연 이력 수집 — 한 해 동안 올림픽공원(KOPIS 시설 FC001247)에서 열린 공연과 공연장 좌석 수.
 * 사용: npx tsx --env-file=.env scripts/fetch-kopis-history.ts [연도=2025]
 * 결과: data/processed/kopis-history-<연도>.json
 *   halls: 공연장(mt13id) → 이름·좌석 수(seatscale)  — prfplc/FC001247 실제 응답
 *   shows: 공연별 공연장·좌석 수·기간·요일별 시작 시각(dtguidance)·러닝타임 — pblprfr 목록(월 단위) + pblprfr/{mt20id} 상세
 * 키 값은 출력하지 않는다. KOPIS 이용 조건: 출처 명시.
 */
import { writeFileSync } from "node:fs";
import { XMLParser } from "fast-xml-parser";

const YEAR = process.argv[2] ?? "2025";
const KEY = process.env.KOPIS_API_KEY;
if (!KEY) throw new Error("KOPIS_API_KEY 없음");
const parser = new XMLParser({ ignoreAttributes: true, parseTagValue: false, trimValues: true });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Rec = Record<string, unknown>;
const arr = <T,>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const dot = (s: string) => s.replace(/\./g, "-");

async function call(path: string): Promise<Rec[]> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`https://www.kopis.or.kr/openApi/restful/${path}${path.includes("?") ? "&" : "?"}service=${encodeURIComponent(KEY!)}`, { signal: AbortSignal.timeout(30000) });
      const doc = parser.parse(await res.text()) as { dbs?: { db?: Rec | Rec[] } };
      return arr(doc?.dbs?.db);
    } catch (e) {
      if (attempt === 2) throw new Error(`KOPIS 호출 실패(${path.split("?")[0]}): ${String(e).split(KEY!).join("<KEY>")}`);
      await sleep(2000);
    }
  }
  return [];
}

async function main() {
  // 1) 공연장 좌석 수
  const fac = (await call("prfplc/FC001247"))[0] ?? {};
  const halls: Record<string, { name: string; seats: number }> = {};
  for (const h of arr((fac.mt13s as Rec | undefined)?.mt13 as Rec | Rec[] | undefined)) {
    halls[str(h.mt13id)] = { name: str(h.prfplcnm), seats: Number(str(h.seatscale).replace(/,/g, "")) || 0 };
  }
  console.log(`halls ${Object.keys(halls).length}`);

  // 2) 월별 목록(31일 단위)
  const ids = new Map<string, Rec>();
  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, "0");
    const last = new Date(Date.UTC(Number(YEAR), m, 0)).getUTCDate();
    for (let page = 1; page <= 5; page++) {
      const rows = await call(`pblprfr?stdate=${YEAR}${mm}01&eddate=${YEAR}${mm}${last}&cpage=${page}&rows=100&prfplccd=FC001247`);
      rows.forEach((r) => ids.set(str(r.mt20id), r));
      if (rows.length < 100) break;
    }
    await sleep(300);
  }
  console.log(`shows (list) ${ids.size}`);

  // 3) 상세: 공연장·요일별 시작 시각·러닝타임
  const shows: { id: string; title: string; hallId: string; hall: string; seats: number; from: string; to: string; schedule: string; runtimeMin?: number; genre: string }[] = [];
  let n = 0;
  for (const id of ids.keys()) {
    const d = (await call(`pblprfr/${id}`))[0];
    if (!d) continue;
    const hallId = str(d.mt13id);
    const rt = str(d.prfruntime);
    const runtimeMin = Number(rt.match(/(\d+)\s*시간/)?.[1] ?? 0) * 60 + Number(rt.match(/(\d+)\s*분/)?.[1] ?? 0) || undefined;
    shows.push({
      id,
      title: str(d.prfnm),
      hallId,
      hall: halls[hallId]?.name ?? str(d.fcltynm),
      seats: halls[hallId]?.seats ?? 0,
      from: dot(str(d.prfpdfrom)),
      to: dot(str(d.prfpdto)),
      schedule: str(d.dtguidance),
      runtimeMin,
      genre: str(d.genrenm),
    });
    if (++n % 20 === 0) console.log(`  detail ${n}/${ids.size}`);
    await sleep(150);
  }
  shows.sort((a, b) => a.from.localeCompare(b.from));
  const out = `data/processed/kopis-history-${YEAR}.json`;
  writeFileSync(out, JSON.stringify({ fetchedAt: new Date().toISOString(), source: "KOPIS 공연예술통합전산망 (prfplc/FC001247, pblprfr)", year: YEAR, halls, shows }, null, 1));
  console.log(`saved ${out}: ${shows.length} shows, with schedule ${shows.filter((s) => s.schedule).length}, with seats ${shows.filter((s) => s.seats > 0).length}`);
}
void main();
