import { afterEach, describe, expect, it, vi } from "vitest";
import { chooseLostDate, countDateMismatches, lostDedupeKey, MISMATCH_DAYS, newestLostDate, postedDate, receiptDates, titlePeriodEnd } from "@/lib/data/lostDates";
import { parseLostEntries } from "@/lib/data/lostParse";

/**
 * D-077 유실물 최신성: 날짜 규칙(접수일자 → 게시일 → 제목 끝 날짜, regDate 미사용), 불일치 처리, 최신순 정렬·중복 제거,
 * 마지막 구간 수집(totalCount 로 페이지 계산, 모킹), 최근 공고 날짜 표시.
 */
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  vi.restoreAllMocks();
});

describe("날짜 추출 우선순위", () => {
  it("표의 접수일자(공백 섞인 2026/ 10/ 9 포함)가 1순위", () => {
    expect(receiptDates("2026/ 10/ 9 파우치 1 소마미술관 2026/10/21 카드지갑")).toEqual(["2026-10-09", "2026-10-21"]);
    const c = chooseLostDate("2026년 10월 21일까지 습득물 현황입니다.", "2026 년 10 월 21 일 게시 접수일자 2026/ 10/21 카드지갑 1");
    expect(c).toMatchObject({ date: "2026-10-21", basis: "receipt", posted: "2026-10-21", mismatch: false });
  });
  it("표가 없으면 본문 게시일, 그것도 없으면 제목 기간의 끝 날짜", () => {
    expect(postedDate("다음과 같은 … 2024 년 11 월 12 일 게시")).toBe("2024-11-12");
    expect(chooseLostDate("11월 10일 습득물 안내", "2024 년 11 월 12 일 게시 … 경찰서로 이관")).toMatchObject({ date: "2024-11-12", basis: "posted" });
    expect(titlePeriodEnd("2024년 10월 20일 ~ 10월 23일까지 습득물 현황입니다.")).toBe("2024-10-23");
    expect(titlePeriodEnd("2017년 10월29일 ~ 11월8일까지 습득물 현황입니다.")).toBe("2017-11-08");
    expect(chooseLostDate("2026년 11월 18일까지 습득물 현황입니다.", "표 없음")).toMatchObject({ date: "2026-11-18", basis: "title" });
    expect(chooseLostDate("11월 10일 이전 습득물 이관 안내", "날짜 없음").date).toBeUndefined();
  });
  it("게시일이 접수일과 1년 가까이 어긋나면(원천 오기) 접수일자를 쓰고 불일치로 센다 — 알려진 사례는 364일 차", () => {
    expect(MISMATCH_DAYS).toBeLessThan(364);
    const body = "2019 년 04 월 14 일 게시 접수일자 2020/04/03 지갑 1 공원 내 2020/04/12 우산 1";
    const c = chooseLostDate("2020년 4월 3일 ~ 4월 12일까지 습득물 현황입니다.", body);
    expect(c).toMatchObject({ date: "2020-04-12", basis: "receipt", posted: "2019-04-14", mismatch: true });
    expect(countDateMismatches([{ item: "a", detail: body }, { item: "b", detail: "2024 년 11 월 12 일 게시 2024/11/10 휴대폰 1" }])).toBe(1);
  });
  it("regDate 는 쓰지 않는다(적재 시각)", () => {
    expect(chooseLostDate("안내", "regDate 2021-12-27 05:51:54 뿐").date).toBeUndefined();
  });
});

describe("표 파싱 — 2026년 공고의 공백 섞인 날짜", () => {
  it("2026/ 10/ 9 행도 한 줄로 읽고 반환완료를 연락됨으로", () => {
    const body =
      "(평화의 광장 안내센터) 습득물 공고 접수일자 품 명 수 량 습득장소 형상 · 모양 · 색채 · 품질 · 특징 등 비 고 " +
      "2026/ 10/ 9 파우치 1 소마미술관 주변 상호명, 색상, 내용물 등으로 확인 가능 2026/10/21 카드지갑 1 공원 내 성함, 색상, 특징 등으로 확인 가능 반환완료 ※평화의 광장 습득물은";
    const e = parseLostEntries(body);
    expect(e).toHaveLength(2);
    expect(e[0]).toMatchObject({ date: "2026-10-09", item: "파우치", qty: 1, place: "소마미술관 주변" });
    expect(e[1]).toMatchObject({ date: "2026-10-21", item: "카드지갑", contacted: true });
  });
});

describe("정규화 — 중복 제거·최신순", () => {
  it("적재마다 반복된 같은 공고는 하나로, foundDate 내림차순", async () => {
    const { normalizeLostItems } = await import("@/lib/data/adapters/lostItems");
    const rec = (title: string, description: string, regDate: string) => ({ title, description, regDate, collectionDb: "올림픽공원 유실물 정보(공지)" });
    const a = rec("2026년 10월 21일까지 습득물 현황입니다.", "<h1>(평화의 광장 안내센터) 습득물 공고</h1>2026 년 10 월 21 일 게시 비 고 2026/ 10/21 카드지갑 1 공원 내 성함, 색상 등으로 확인 가능", "2026-11-30 04:12:46");
    const items = normalizeLostItems([
      rec("2024년 10월 20일 ~ 10월 23일까지 습득물 현황입니다.", "2024 년 10 월 31 일 게시 비 고 2024/10/20 카드지갑 1 소마미술관 2024/10/23 머니클립 1 공원 내", "2024-12-17 03:59:21"),
      a,
      { ...a, regDate: "2026-11-18 01:00:00" }, // 같은 글, 다른 적재
      rec("11월 10일 이전 습득물 이관 안내", "날짜 없는 안내", "2024-12-17 03:59:21"), // 날짜가 없으면 제외
    ]);
    expect(items.map((i) => i.foundDate)).toEqual(["2026-10-21", "2024-10-23"]);
    expect(items[0].place).toBe("평화의 광장 안내센터");
    expect(lostDedupeKey(" 제목 ", "본문  두 칸")).toBe(lostDedupeKey("제목", "본문 두 칸"));
  });
  it("가장 최근 공고 날짜", () => {
    expect(newestLostDate([{ foundDate: "2024-10-23" }, { foundDate: "2026-10-21" }, { foundDate: "bad" }])).toBe("2026-10-21");
    expect(newestLostDate([])).toBeUndefined();
  });
});

describe("마지막 구간 수집(모킹) — totalCount 로 페이지 계산", () => {
  const xml = (total: number, n: number, from: number) =>
    `<response><header><resultCode>0000</resultCode></header><body><totalCount>${total}</totalCount><numOfRows>${n}</numOfRows><items>${Array.from(
      { length: n },
      (_, i) => `<item><title>row ${from + i}</title><regDate>2026-11-30</regDate><description>d</description></item>`,
    ).join("")}</items></body></response>`;
  function mockApi(total: number) {
    const calls: { numOfRows: number; pageNo: number }[] = [];
    globalThis.fetch = vi.fn(async (u: string | URL | Request) => {
      const url = new URL(String(u));
      const numOfRows = Number(url.searchParams.get("numOfRows"));
      const pageNo = Number(url.searchParams.get("pageNo"));
      calls.push({ numOfRows, pageNo });
      const from = (pageNo - 1) * numOfRows + 1;
      const n = Math.max(0, Math.min(numOfRows, total - from + 1));
      return new Response(xml(total, n, from), { headers: { "content-type": "application/xml" } });
    }) as typeof fetch;
    return calls;
  }
  it("처음(총 건수 모름): numOfRows=1 조회 → 마지막 1000행 구간 한 번(57,376행이면 1007행×57페이지)", async () => {
    process.env.KCISA_KEY_LOSTITEMS ||= "test-key-for-lost";
    const calls = mockApi(57376);
    const { fetchLostTail } = await import("@/lib/data/adapters/lostItems");
    const rows = await fetchLostTail(0, false);
    expect(calls).toEqual([{ numOfRows: 1, pageNo: 1 }, { numOfRows: 1007, pageNo: 57 }]);
    expect(rows.length).toBe(57376 - 56 * 1007); // 984
    expect(rows.at(-1)?.title).toBe("row 57376");
  });
  it("총 건수가 늘었으면(새 적재) 기억한 값으로 한 번 받고 다음 페이지를 한 번 더 받는다", async () => {
    const calls = mockApi(57976);
    const { fetchLostTail } = await import("@/lib/data/adapters/lostItems");
    const rows = await fetchLostTail(0, false);
    expect(calls).toEqual([{ numOfRows: 1007, pageNo: 57 }, { numOfRows: 1007, pageNo: 58 }]);
    expect(rows.at(-1)?.title).toBe("row 57976");
    expect(rows.length).toBe(57976 - 56 * 1007);
  });
});
