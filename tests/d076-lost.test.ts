import { describe, expect, it } from "vitest";
import { lostStatus, lostSummary } from "@/lib/data/lostStatus";
import { buildTransfers } from "@/lib/data/lostTransfer";

/**
 * 유실물 보관 상태 — D-076 L1 의 '접수일 + 183일' 규칙은 D-080 에서 없앴다.
 * 근거: "6개월 자체 보관"은 2024-10-31 공고 한 건의 문장이고 2024-11-12 공고부터는 약 한 달마다 경찰서로 이관한다고 안내한다.
 * 183일 규칙은 이관된 물건 36건을 '보관 중'으로 잘못 보여 주었다(2026-11-30 저장본 기준 37건 중 36건). 자세한 판정 시험은 tests/d080-lost-transfer.test.ts.
 */
describe("유실물 보관 상태(이관 안내 기준)", () => {
  const now = Date.parse("2026-11-30T12:00:00+09:00");
  const transfers = buildTransfers([{ item: "2026년 10월 29일 ~11월 16일 까지 습득물 이관 안내", detail: "2026년 10월 29일 ~11월 16일 까지 습득물은 유실물 처리 규정에 의해 11월 18일자로 송파경찰서로 이관 되었습니다." }]);
  it("접수 뒤 183일이 안 지났어도 이관 기간에 들면 '보관 중'이 아니라 '이관됨'", () => {
    expect(lostStatus({ date: "2026-11-01" }, transfers, now).status).toBe("transferred");
    expect(lostStatus({ date: "2026-11-18" }, transfers, now).status).toBe("held");
    expect(lostStatus({ date: "2026-05-01" }, transfers, now).status).toBe("check");
    expect(lostStatus({ date: "2026-05-01", contacted: true }, transfers, now).status).toBe("contacted");
  });
  it("요약: 전체 n 과 상태별 개수", () => {
    expect(lostSummary([{ date: "2026-11-01" }, { date: "2026-05-01" }, { date: "2026-11-20", contacted: true }, { date: "2026-11-18" }], transfers, now)).toEqual({ n: 4, held: 1, transferred: 1, check: 1, contacted: 1 });
  });
});
