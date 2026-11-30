import { describe, expect, it } from "vitest";
import { newestLostDate } from "@/lib/data/lostDates";
import { parseLostEntries, splitSameDateItems } from "@/lib/data/lostParse";
import { lostStatus, lostSummary } from "@/lib/data/lostStatus";
import { buildTransfers, isTransferNotice, latestTransfer, parseTransferSentences, transferCycleDays, transferFor } from "@/lib/data/lostTransfer";

/**
 * D-080 유실물 보관 상태: 이관 안내 문장(별도 글·목록 글 끝) → 이관 기록 → 물건마다 이관됨 / 안내센터 보관 중 / 확인 필요.
 * 문장은 모두 실제 공고(KSClost, 2026-11-30 저장본)의 것이다.
 */
const S = {
  range: "2026년 10월 29일 ~11월 16일 까지 습득물은 유실물 처리 규정에 의해 11월 18일자로 송파경찰서로 이관 되었습니다.",
  range2: "2026년 9월 9일 ~10월 13일 까지 습득물은 유실물 처리 규정에 의해 10월 14일자로 송파경찰서로 이관 되었습니다.",
  until: "2026년 07월 11일 까지 습득물은 유실물 처리 규정에 의해 07월 14일자로 경찰서로 이관 되었습니다.",
  until2: "2026년 06월 08일 까지 습득물은 유실물 처리 규정에 의해 06월 09일자로 경찰서로 이관 되었습니다.",
  before: "(만남의 광장 안내센터) 습득물 공고 … 2024/11/10 휴대폰 1 벨로드롬 ※만남의 광장 습득물은 문의 주시기 바랍니다 . 2024년 10월 23일 이전 습득물은 유실물 처리 규정에 의해 11월 12일자로 경찰서로 이관 되었습니다.",
  yearWrap: "2025년 12월 28일 까지 습득물은 유실물 처리 규정에 의해 1월 06일자로 경찰서로 이관 되었습니다.",
  y2016: "안녕하세요. 올림픽공원 안내센터 입니다. 2016년 6월 30일 이전 입고된 습득물들에 관해서는 2016년 7월 19일 부로 송파경찰서 생활질서계로 이관 되었음을 알려드립니다.",
  list: "(평화의 광장 안내센터) 습득물 공고 다음과 같은 습득물을 보관하고 있으니 … 2026 년 11 월 18 일 게시 … 2026/11/18 카드지갑 1 공원 내 성함, 색상 등으로 확인 가능",
  keep6: "위에 해당하는 습득물은 유실물 처리 취급 지침에 따라 6개월 자체 보관 후 처분 됩니다 . 2024년 3월 31일 이전 습득물은 유실물 처리 규정에 의해 처분 되었음을 알립니다.",
};

describe("이관 문장 추출(표기 변형)", () => {
  it("기간이 적힌 글: 시작·끝·이관일·넘긴 곳", () => {
    expect(parseTransferSentences(S.range)).toEqual([{ from: "2026-10-29", to: "2026-11-16", on: "2026-11-18", police: "송파경찰서" }]);
    expect(parseTransferSentences(S.range2)[0]).toMatchObject({ from: "2026-09-09", to: "2026-10-13", on: "2026-10-14" });
  });
  it("'~까지'·'이전'만 적힌 글, 0 붙은 월·일, '경찰서'만 적힌 글", () => {
    expect(parseTransferSentences(S.until)).toEqual([{ from: undefined, to: "2026-07-11", on: "2026-07-14", police: "경찰서" }]);
    expect(parseTransferSentences(S.before)).toEqual([{ from: undefined, to: "2024-10-23", on: "2024-11-12", police: "경찰서" }]);
  });
  it("12월 접수분을 1월에 이관하면 이관 연도는 다음 해", () => {
    expect(parseTransferSentences(S.yearWrap)[0]).toMatchObject({ to: "2025-12-28", on: "2026-01-06" });
  });
  it("2016년 글 형식('이전 입고된 … 부로 송파경찰서 … 이관')", () => {
    expect(parseTransferSentences(S.y2016)).toEqual([{ to: "2016-06-30", on: "2016-07-19", police: "송파경찰서" }]);
  });
  it("습득물 목록·'6개월 자체 보관 후 처분' 문장은 이관이 아니다", () => {
    expect(parseTransferSentences(S.list)).toEqual([]);
    expect(parseTransferSentences(S.keep6)).toEqual([]);
    expect(isTransferNotice("2026년 10월 29일 ~11월 16일 까지 습득물 이관 안내")).toBe(true);
    expect(isTransferNotice("2026년 11월 18일까지 습득물 현황입니다.")).toBe(false);
  });
});

const posts = [
  { item: "2026년 11월 18일까지 습득물 현황입니다.", detail: S.list, foundDate: "2026-11-18" },
  { item: "2026년 10월 29일 ~11월 16일 까지 습득물 이관 안내", detail: S.range, foundDate: "2026-11-16" },
  { item: "2026년 9월 9일 ~ 10월 13일까지 습득물 이관 안내", detail: S.range2, foundDate: "2026-10-13" },
  { item: "2026년 07월 11일까지 습득물 이관 안내", detail: S.until, foundDate: "2026-07-11" },
  { item: "2026년 06월 08일까지 습득물 이관 안내", detail: S.until2, foundDate: "2026-06-08" },
  { item: "2016년 6월 30일 이전 습득물 이관 현황입니다.", detail: S.y2016, foundDate: "2016-06-30" },
];
const transfers = buildTransfers(posts);
const now = Date.parse("2026-11-30T12:00:00+09:00");

describe("이관 기록과 기간 포함 판정", () => {
  it("끝 날짜 오름차순, 기간 시작: 적혀 있으면 그대로, 없으면 앞 이관 끝의 다음 날, 앞이 없거나 멀면 끝 − 주기", () => {
    expect(transfers.map((x) => `${x.from}~${x.to}→${x.on}`)).toEqual([
      `2016-03-31~2016-06-30→2016-07-19`, // 앞 기록 없음 → 끝 − (주기 92일 − 1)
      `2026-03-09~2026-06-08→2026-06-09`, // 2016 과 멀다(120일 초과) → 끝 − (주기 − 1)
      `2026-06-09~2026-07-11→2026-07-14`, // 앞 이관 끝(06-08) 다음 날
      `2026-09-09~2026-10-13→2026-10-14`,
      `2026-10-29~2026-11-16→2026-11-18`,
    ]);
    expect(transferCycleDays(transfers)).toBe(92); // 이관일 간격 35(06-09→07-14)·92(07-14→10-14)·35(10-14→11-18) 중 최댓값. 120일 넘는 공백(2016→2026)은 세지 않는다
  });
  it("접수일이 기간 안이면 그 이관, 기간 사이 빈 날짜는 없음", () => {
    expect(transferFor("2026-10-29", transfers)?.on).toBe("2026-11-18");
    expect(transferFor("2026-11-16", transfers)?.on).toBe("2026-11-18");
    expect(transferFor("2026-10-20", transfers)).toBeUndefined(); // 10-14 ~ 10-28 은 어느 이관 안내에도 없다
    expect(transferFor("2026-11-17", transfers)).toBeUndefined();
  });
  it("같은 이관을 제목과 본문에서 두 번 읽어도 한 건", () => {
    expect(buildTransfers([{ item: "2026년 10월 29일 ~11월 16일 까지 습득물 이관 안내", detail: S.range }, { item: "다른 글", detail: S.range }])).toHaveLength(1);
  });
});

describe("추정 이관 주기는 가장 최근에 이어진 기록만 본다", () => {
  it("2016~2017년의 긴 간격(106일)은 2024-11 이후 주기에 섞지 않는다", () => {
    const ons = ["2016-12-26", "2017-04-11", "2017-06-28", "2024-11-12", "2024-12-03", "2025-01-07", "2025-06-04", "2025-08-06", "2025-09-09"];
    expect(transferCycleDays(ons.map((on) => ({ on })))).toBe(63); // 2025-06-04 → 08-06
    expect(transferCycleDays([{ on: "2026-11-18" }])).toBe(63); // 기록 1건: 기본값
  });
});

describe("세 상태 분류", () => {
  it("실제 문장: 10/29~11/16 접수 물건은 '이관됨(2026-11-18, 송파경찰서)'", () => {
    for (const date of ["2026-10-29", "2026-11-04", "2026-11-16"]) {
      const r = lostStatus({ date }, transfers, now);
      expect(r.status).toBe("transferred");
      expect(r.transfer).toMatchObject({ on: "2026-11-18", police: "송파경찰서" });
    }
  });
  it("가장 최근 이관 뒤에 접수되고 이관 주기 안이면 '안내센터 보관 중(이관 예정)'", () => {
    expect(lostStatus({ date: "2026-11-18" }, transfers, now).status).toBe("held");
    expect(lostStatus({ date: "2026-11-17" }, transfers, now).status).toBe("held");
  });
  it("이관 주기를 넘겼는데 이관 안내가 없으면 '확인 필요'(보관 중이라고 하지 않는다)", () => {
    const later = Date.parse("2027-03-01T12:00:00+09:00"); // 11-18 접수 뒤 103일 > 주기 92일
    expect(lostStatus({ date: "2026-11-18" }, transfers, later).status).toBe("check");
  });
  it("이관 안내가 없는 기간·옛 물건은 '확인 필요', 연락완료는 '주인 연락됨'", () => {
    expect(lostStatus({ date: "2026-10-20" }, transfers, now).status).toBe("check");
    expect(lostStatus({ date: "2019-05-01" }, transfers, now).status).toBe("check");
    expect(lostStatus({ date: "2026-11-04", contacted: true }, transfers, now).status).toBe("contacted");
    expect(lostStatus({ date: "2026-11-18" }, [], now).status).toBe("check"); // 이관 기록을 하나도 못 읽으면 판정하지 않는다
  });
  it("요약 개수의 합은 전체와 같다", () => {
    const c = lostSummary([{ date: "2026-11-18" }, { date: "2026-11-04" }, { date: "2026-10-20" }, { date: "2026-11-04", contacted: true }], transfers, now);
    expect(c).toEqual({ n: 4, held: 1, transferred: 1, check: 1, contacted: 1 });
    expect(c.held + c.transferred + c.check + c.contacted).toBe(c.n);
  });
});

describe("최근 습득물 공고와 최근 이관 구분", () => {
  it("가장 최근 습득물 공고는 이관 안내 글을 빼고 고른다", () => {
    expect(newestLostDate(posts)).toBe("2026-11-18");
    expect(newestLostDate(posts.filter((p) => !p.item.includes("11월 18일")))).toBe(undefined); // 남은 글은 모두 이관 안내
    expect(newestLostDate([{ foundDate: "2026-11-16", item: "2026년 11월 16일까지 습득물 현황입니다." }, { foundDate: "2026-11-30", item: "2026년 11월 30일까지 습득물 이관 안내" }])).toBe("2026-11-16");
  });
  it("가장 최근 이관은 이관일 기준", () => {
    expect(latestTransfer(transfers)).toMatchObject({ from: "2026-10-29", to: "2026-11-16", on: "2026-11-18", police: "송파경찰서" });
    expect(latestTransfer([])).toBeUndefined();
  });
});

describe("수집 정규화 — 제목에 연도가 없는 이관 안내도 빠지지 않는다", () => {
  it("'11월 10일 이전 습득물 이관 안내'는 본문 문장의 습득 기간 끝(2024-11-10)으로 날짜를 잡고 status 는 '이관 안내'", async () => {
    const { normalizeLostItems } = await import("@/lib/data/adapters/lostItems");
    const items = normalizeLostItems([
      { title: "11월 10일 이전 습득물  이관 안내", description: "2024년 11월 10일 까지 습득물은 유실물 처리 규정에 의해 12월 03일자로 경찰서로 이관 되었습니다.", regDate: "2024-12-17 03:59:21" },
      { title: "2026년 11월 18일까지 습득물 현황입니다.", description: "2026 년 11 월 18 일 게시 비 고 2026/11/18 카드지갑 1 공원 내 성함, 색상 등으로 확인 가능", regDate: "2026-11-30 04:12:46" },
    ]);
    expect(items.map((i) => `${i.foundDate} ${i.status}`)).toEqual(["2026-11-18 공고", "2024-11-10 이관 안내"]);
    expect(buildTransfers(items)[0]).toMatchObject({ to: "2024-11-10", on: "2024-12-03", police: "경찰서" });
  });
});

describe("표 파싱 — 한 날짜 칸에 물건이 여러 개인 공고", () => {
  // 실제 공고(2026-11-04 게시)의 표: 날짜 칸 하나에 세 줄
  const body =
    "(평화의 광장 안내센터) 습득물 공고 접수일자 품 명 수 량 습득장소 형상 · 모양 · 색채 · 품질 · 특징 등 비 고 " +
    "2026/ 11/ 4 킥보드 1 지구촌 공원 상호명, 색상 등으로 확인 가능 반환 완료 킥보드 1 지구촌 공원 상호명, 색상 등으로 확인 가능 반환 완료 여행용가방 1 지구촌 공원 상호명, 내용물 등으로 확인가능 ※평화의 광장 습득물은";
  it("물건마다 한 줄로 나누고 반환 완료를 물건별로 읽는다(전에는 한 줄로 합쳐져 둘째·셋째 물건이 사라지고 반환 완료를 놓쳤다)", () => {
    const e = parseLostEntries(body);
    expect(e.map((x) => `${x.date} ${x.item} ${x.qty} ${x.place} ${x.contacted ? "연락됨" : "-"}`)).toEqual([
      "2026-11-04 킥보드 1 지구촌 공원 연락됨",
      "2026-11-04 킥보드 1 지구촌 공원 연락됨",
      "2026-11-04 여행용가방 1 지구촌 공원 -",
    ]);
    expect(e[2].how).toBe("상호명, 내용물 등으로 확인가능");
  });
  it("확인 방법 뒤의 덧말은 물건으로 나누지 않는다", () => {
    expect(splitSameDateItems("휴대폰 1 벨로드롬 색상, 특징 등으로 확인 가능 케이스 있음")).toHaveLength(1);
    expect(splitSameDateItems("모자 1 만남의 광장 색상, 특징 등으로 확인 가능 외투 1 한얼교 색상, 특징 등으로 확인 가능")).toHaveLength(2);
    expect(splitSameDateItems("카드지갑 1 공원 내 성함, 색상 등으로 확인 가능 반환완료")).toEqual(["카드지갑 1 공원 내 성함, 색상 등으로 확인 가능 반환완료"]);
  });
});
