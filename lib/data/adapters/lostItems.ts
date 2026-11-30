import { readFile } from "node:fs/promises";
import path from "node:path";
import { createAdapter } from "../adapter";
import { fetchKcisaPage, htmlToText, type KcisaRecord } from "../kcisa";
import { chooseLostDate, lostDedupeKey } from "../lostDates";
import { isTransferNotice, parseTransferSentences } from "../lostTransfer";
import { maskPII } from "../mask";
import { datasetInfo } from "../registry";
import type { LostItem } from "../types";

/**
 * 올림픽공원 및 미사경정공원 유실물 — api.kcisa.kr/openapi/service/rest/meta/KSClost (KCISA_KEY_LOSTITEMS)
 * 실제 호출로 확인(2026-11-30 전수 1회 스캔, 58페이지·272MB — 조사용, 저장 안 함):
 *  - 요청 인자는 serviceKey·numOfRows·pageNo 뿐(정렬·기간 없음). totalCount 57,376 이지만 **같은 공고가 적재(regDate)마다 반복**돼 고유 공고는 443건.
 *  - 적재는 며칠 간격으로 누리집 게시판 전체(약 300건)를 다시 넣고, 행은 regDate **오름차순**으로 쌓인다 → 첫 페이지는 2018~2024년 공고(가장 오래된 적재),
 *    가장 최근 공고(2026-11-18 게시)는 **마지막 페이지**에 있다. 종전 요청(numOfRows 50, pageNo 1)은 그래서 2024-11 이후 공고를 하나도 받지 못했다.
 *  - 레코드 = 습득물 공고 글(title "2026년 10월 21일까지 습득물 현황입니다.", description 에 접수일자·품명·수량·습득장소·특징 표, 게시일 문구, 안내센터 전화).
 *  - numOfRows 는 1000 을 넘겨도 된다(1007 확인). 호출 제한 5초당 1회, 간헐 504.
 * 수집(D-077): totalCount 로 **마지막 1000행 구간**만 받는다 — P = floor(T/1000), N = ceil(T/P) 로 한 번에(4~5MB, 약 3.5초).
 *   T 는 메모리에 기억한 값 → 없으면 저장본의 meta.totalCount(snapshot-live 가 적음, 인스턴스가 처음 뜰 때 1회 호출로 끝나 /developers 의 8초 안에 든다) → 그것도 없으면 numOfRows=1 조회.
 *   받은 응답의 totalCount 가 더 크면(새 적재) 다음 페이지도 받는다(5.5초 간격, 이때는 8초를 넘어 /developers 가 저장본으로 표시될 수 있다 — 정직한 표시). 1000행 이상 응답은 Next 캐시에 넣지 않는다(no-store).
 * 정규화: 같은 공고(제목+본문)는 하나로, 날짜는 lib/data/lostDates 규칙(접수일자 → 게시일 → 제목 끝 날짜, regDate 미사용), 최신순 정렬. 개인정보 마스킹.
 */
const WINDOW = 1000;
const GAP_MS = 5500; // 문화데이터광장 호출 제한(5초당 1회)
let lastTotal = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 저장본에 적힌 totalCount(없으면 0) */
async function seedFromSnapshot(): Promise<number> {
  try {
    const j = JSON.parse(await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "data/processed/lostItems.json"), "utf8")) as { meta?: { totalCount?: number } };
    return Number(j.meta?.totalCount) || 0;
  } catch {
    return 0;
  }
}

/** 마지막 WINDOW 행 구간을 받는다(테스트에서 gapMs 를 0, useSnapshotSeed 를 false 로) */
export async function fetchLostTail(gapMs = GAP_MS, useSnapshotSeed = true): Promise<KcisaRecord[]> {
  const ep = datasetInfo("lostItems").endpoint!;
  const opts = { timeoutMs: 30000 };
  let known = lastTotal || (useSnapshotSeed ? await seedFromSnapshot() : 0);
  if (!known) {
    known = (await fetchKcisaPage("lostItems", ep, { numOfRows: 1, pageNo: 1, ...opts })).totalCount;
    await sleep(gapMs);
  }
  const P = Math.max(1, Math.floor(known / WINDOW));
  const N = Math.max(100, Math.ceil(known / P));
  const page = await fetchKcisaPage("lostItems", ep, { numOfRows: N, pageNo: P, ...opts });
  lastTotal = page.totalCount || known;
  const rows = [...page.items];
  if (P * N < page.totalCount) {
    // 기억한 총 건수보다 늘었다(새 적재) → 그 다음 페이지에 최신 공고가 있다
    await sleep(gapMs);
    rows.push(...(await fetchKcisaPage("lostItems", ep, { numOfRows: N, pageNo: P + 1, ...opts })).items);
  }
  return rows;
}

export function normalizeLostItems(raw: KcisaRecord[]): LostItem[] {
  const seen = new Set<string>();
  const out: LostItem[] = [];
  for (const r of raw) {
    if (!r.title) continue;
    const k = lostDedupeKey(r.title, r.description);
    if (seen.has(k)) continue;
    seen.add(k);
    const text = htmlToText(r.description);
    // 이관 안내 글("11월 10일 이전 습득물 이관 안내"처럼 제목에 연도가 없는 글 포함)은 본문 문장의 습득 기간 끝 날짜로(D-080) — 날짜를 못 잡아 빠지면 그 기간 물건의 이관 사실을 알 수 없다
    const transfer = isTransferNotice(r.title);
    const d = chooseLostDate(r.title, text).date ?? (transfer ? parseTransferSentences(`${r.title}. ${text}`)[0]?.to : undefined);
    if (!d) continue;
    const center = text.match(/\(([^)]*안내센터)\)/)?.[1];
    out.push({
      id: r.uci || `lost-${out.length}`,
      item: maskPII(r.title.trim())!,
      detail: maskPII(text.slice(0, 2000)),
      place: center,
      foundDate: d,
      park: /미사/.test(`${r.collectionDb} ${text}`) ? "미사경정공원" : "올림픽공원",
      status: transfer ? "이관 안내" : "공고",
    });
  }
  return out.sort((a, b) => b.foundDate.localeCompare(a.foundDate));
}

export const lostItems = createAdapter<KcisaRecord[], LostItem>({
  key: "lostItems",
  ttl: 3600,
  fetchLive: () => fetchLostTail(),
  normalize: normalizeLostItems,
  snapshotMeta: () => ({ totalCount: lastTotal }),
});
