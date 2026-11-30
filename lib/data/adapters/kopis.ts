import { readFileSync } from "node:fs";
import path from "node:path";
import { XMLParser } from "fast-xml-parser";
import { ApiError } from "../keys";
import { createAdapter } from "../adapter";
import type { EventItem } from "../types";
import { addDays, todayKST } from "@/lib/time";
import { mapLimit } from "../concurrency";

/**
 * 공연예술통합전산망(KOPIS) — www.kopis.or.kr/openApi/restful (KOPIS_API_KEY, 파라미터 service=)
 * 실제 호출 확인(2026-11-27):
 *   시설 검색 prfplc?shprfnmfct=올림픽공원 → "올림픽공원" mt10id FC001247, 공연장 12곳(mt13id FC001247-01 KSPO DOME(체조경기장) …)
 *   목록 pblprfr?stdate&eddate&cpage&rows&prfplccd=FC001247 → db[]{mt20id, prfnm, prfpdfrom "2026.11.27", prfpdto, fcltynm, poster, area, genrenm, openrun, prfstate}
 *     11/27~1/31 21건, 전부 poster 있음
 *   상세 pblprfr/{mt20id} → mt13id(공연장), prfcast, prfruntime "2시간 10분", prfage, pcseguidance(가격), poster,
 *     dtguidance "금요일(19:00), 토요일(18:00), 일요일(17:00)", relates.relate[]{relatenm, relateurl}(예매처), prfstate
 *   이용 조건: 키 유효 1년, 3개월 미사용 시 승인 취소. KOPIS API 활용 시 출처 명시 필수.
 */
const FACILITY = "FC001247";
/** 상세 호출 동시 수(외부 기관 서버 부담 제한: KOPIS 동시 4개 이하) */
export const KOPIS_CONCURRENCY = 4;
/** 공연장 코드(mt13id 뒤 2자리) → 앱 공연장 id. 벨로드롬·K-아트홀·평화광장 등은 앱 공연장 목록에 없어 미지정 */
const HALL: Record<string, string> = { "01": "kspodome", "02": "arena", "03": "olympichall", "04": "muselive", "05": "woori", "07": "lawn88", "08": "waterstage" };
const parser = new XMLParser({ ignoreAttributes: true, parseTagValue: false, trimValues: true });
const dot = (s?: string) => (s && /^\d{4}\.\d{2}\.\d{2}$/.test(s) ? s.replace(/\./g, "-") : undefined);
const arr = <T,>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
type Rec = Record<string, unknown>;

async function call(path: string): Promise<Rec[]> {
  const key = process.env.KOPIS_API_KEY;
  if (!key) throw new ApiError("no-key", "키 없음");
  let res: Response;
  try {
    res = await fetch(`https://www.kopis.or.kr/openApi/restful/${path}${path.includes("?") ? "&" : "?"}service=${encodeURIComponent(key)}`, {
      signal: AbortSignal.timeout(20000),
      next: { revalidate: 3600 }, // 공연 일정은 1시간(D-073). Next 데이터 캐시는 인스턴스 간 공유라 상세 호출(~20회)도 시간당 한 번
    } as RequestInit);
  } catch {
    throw new ApiError("no-response", "응답 없음(타임아웃)");
  }
  if (res.status === 401 || res.status === 403) throw new ApiError("key-error", `키오류(HTTP ${res.status})`);
  if (res.status >= 500) throw new ApiError("no-response", `응답 없음(HTTP ${res.status})`);
  const text = await res.text();
  const doc = parser.parse(text) as { dbs?: { db?: Rec | Rec[] } };
  if (!doc?.dbs) throw new ApiError("bad-response", text.slice(0, 80).replace(/\s+/g, " "));
  return arr(doc.dbs.db);
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function normalizeKopis(d: Rec): EventItem | null {
  const id = str(d.mt20id);
  const title = str(d.prfnm);
  const start = dot(str(d.prfpdfrom));
  if (!id || !title || !start) return null;
  const hall = str(d.mt13id).split("-")[1];
  const rt = str(d.prfruntime);
  const runtimeMin = (Number(rt.match(/(\d+)\s*시간/)?.[1] ?? 0) * 60 + Number(rt.match(/(\d+)\s*분/)?.[1] ?? 0)) || undefined;
  const relates = arr((d.relates as Rec | undefined)?.relate as Rec | Rec[] | undefined)
    .map((r) => ({ name: str(r.relatenm), url: str(r.relateurl) }))
    .filter((r) => r.url.startsWith("http"));
  return {
    id,
    title,
    venue: HALL[hall],
    startDate: start,
    endDate: dot(str(d.prfpdto)) ?? start,
    runtimeMin,
    imageUrl: str(d.poster).replace(/^https?:\/\/(www\.)?kopis\.or\.kr/, "https://kopis.or.kr") || undefined, // www 는 301 → https 로 바로 열리는 주소
    schedule: str(d.dtguidance) || undefined,
    price: str(d.pcseguidance) || undefined,
    cast: str(d.prfcast) || undefined,
    age: str(d.prfage) || undefined,
    genre: str(d.genrenm) || undefined,
    booking: relates.length ? relates : undefined,
    lang: "ko",
  };
}

/**
 * 상세 호출이 실패해 목록 정보만 남은 공연(공연장·요일별 시작 시각·가격이 비어 있음)을 저장본(data/processed/kopis.json, 읽기만)의 같은 공연으로 채운다.
 * 2026-12-01 실측: 상세 26건 중 18건이 실패한 채 '실시간'으로 들어와 공연장이 빠졌고, 같은 공연이 공연정보 통합 쪽 항목과 합쳐지지 않아
 * 주말 공연이 5건인데 7건으로 나왔다(F-10). 기간·제목은 실시간 목록 값을 쓰고, 상세 항목만 저장본에서 가져온다. 저장본에도 없는 새 공연은 목록 정보만 둔다.
 */
export function fillFromSnapshot(items: EventItem[], snapshot?: EventItem[]): EventItem[] {
  if (!items.some((e) => !e.venue && !e.schedule)) return items;
  let snap = snapshot;
  if (!snap) {
    try {
      snap = (JSON.parse(readFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), "data/processed/kopis.json"), "utf8")) as { items: EventItem[] }).items;
    } catch {
      return items;
    }
  }
  const byId = new Map(snap.map((e) => [e.id, e]));
  return items.map((e) => {
    if (e.venue || e.schedule) return e;
    const s = byId.get(e.id);
    return s ? { ...s, title: e.title, startDate: e.startDate, endDate: e.endDate, imageUrl: e.imageUrl ?? s.imageUrl, genre: e.genre ?? s.genre } : e;
  });
}

export const kopis = createAdapter<Rec[], EventItem>({
  key: "kopis",
  ttl: 3600,
  background: true, // 목록 1회 + 공연별 상세 호출(약 20회) → 저장본을 먼저 보여 주고 뒤에서 갱신
  fetchLive: async () => {
    const today = todayKST();
    const ymd = (d: string) => d.replace(/-/g, "");
    const list: Rec[] = [];
    for (let page = 1; page <= 5; page++) {
      const rows = await call(`pblprfr?stdate=${ymd(addDays(today, -14))}&eddate=${ymd(addDays(today, 180))}&cpage=${page}&rows=100&prfplccd=${FACILITY}`);
      list.push(...rows);
      if (rows.length < 100) break;
    }
    // 상세는 동시 4개까지(D-077, 외부 기관 부담 제한). 실측 2026-11-30: 차례로 부르면 26건 5.3초 → 동시 4개 약 1.5초.
    // 상세가 실패하면 0.5초 뒤 한 번 더 받고, 그래도 안 되면 목록 정보만 남긴다(→ normalize 에서 저장본의 같은 공연 상세로 채운다)
    return mapLimit(
      list.filter((it) => str(it.mt20id)),
      KOPIS_CONCURRENCY,
      async (it) => {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const d = (await call(`pblprfr/${str(it.mt20id)}`))[0];
            if (d && str(d.mt13id)) return d;
          } catch {
            /* 아래에서 다시 */
          }
          if (attempt === 0) await new Promise((r) => setTimeout(r, 500));
        }
        return it;
      },
    );
  },
  normalize: (raw) => fillFromSnapshot(raw.map(normalizeKopis).filter((x): x is EventItem => !!x)),
});
