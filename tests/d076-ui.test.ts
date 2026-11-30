import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { withoutStalePosts } from "@/lib/data/freshness";
import { groupLostEntries } from "@/lib/data/lostStatus";

/** D-076 ② — 화면 전용 규칙(도구 응답은 건드리지 않는다) */
describe("홈 공지 신선도(H5, 화면 전용)", () => {
  const today = "2026-11-30";
  it("날짜가 서로 다른 목록에서는 365일 넘은 글을 빼고, 연도 없는 2021년 글도 날짜로 걸러진다", () => {
    const items = [
      { title: "올림픽공원 10월 공연안내", date: "2021-02-24" },
      { title: "한얼광장 자전거 대여소 임시 운영 중단", date: "2026-06-19" },
      { title: "2027년도 상반기 정기대관 공모 안내", date: "2026-06-04" },
    ];
    expect(withoutStalePosts(items, today).map((p) => p.date)).toEqual(["2026-06-19", "2026-06-04"]);
  });
  it("모든 글의 날짜가 같으면(일괄 적재일) 날짜로 거르지 않고 제목 연도 규칙만 쓴다", () => {
    const items = [
      { title: "2013년 겨울방학특강", date: "2023-01-05" },
      { title: "동절기 운영시간 안내", date: "2023-01-05" },
    ];
    expect(withoutStalePosts(items, today).map((p) => p.title)).toEqual(["동절기 운영시간 안내"]);
  });
  it("도구가 쓰는 withoutOldPosts 는 그대로다(골든 보호)", () => {
    const src = readFileSync("lib/data/freshness.ts", "utf8");
    expect(src).toMatch(/export function withoutOldPosts/);
    expect(readFileSync("lib/tools/notices.ts", "utf8")).not.toMatch(/withoutStalePosts/);
  });
});

describe("유실물 같은 항목 묶기(L2, 화면 전용)", () => {
  it("같은 접수일·품명·장소는 한 줄로 묶고 개수를 센다. 원본 배열은 바꾸지 않는다", () => {
    const rows = [
      { date: "2022-05-04", item: "지갑", place: "올림픽홀" },
      { date: "2022-05-04", item: "지갑", place: "올림픽홀" },
      { date: "2022-05-04", item: "지갑", place: "88마당" },
      { date: "2022-05-05", item: "지갑", place: "올림픽홀" },
    ];
    const g = groupLostEntries(rows);
    expect(g.map((x) => x.dup)).toEqual([2, 1, 1]);
    expect(rows.length).toBe(4);
  });
});

describe("화면 마크업 규칙", () => {
  it("캘린더 오늘 칸에 글자 '오늘'이 있고(색만으로 구분하지 않음) 4개 언어 문구가 있다", () => {
    expect(readFileSync("app/calendar/page.tsx", "utf8")).toMatch(/t\("calendar\.today"\)/);
    for (const l of ["ko", "en", "ja", "zh"]) expect(JSON.parse(readFileSync(`messages/${l}.json`, "utf8")).calendar.today).toBeTruthy();
  });
  it("운영자 로그인: 비밀번호가 비면 입장 버튼이 비활성이고 이유를 보여 준다", () => {
    const src = readFileSync("components/admin/LoginForm.tsx", "utf8");
    expect(src).toMatch(/disabled=\{empty \|\| pending\}/); // F-04: 비어 있거나 서버 확인 중(pending)이면 비활성
    expect(src).toMatch(/useFormStatus/);
    expect(src).toMatch(/pending \? t\("checking"\) : t\("login"\)/);
    expect(src).toMatch(/required/);
    expect(src).toMatch(/emptyHint/);
    expect(src).not.toMatch(/console\.log|localStorage/);
  });
  it("빈 이미지는 회색 상자 대신 사라진다(Thumb onError → null)", () => {
    const src = readFileSync("components/ui/Thumb.tsx", "utf8");
    expect(src).toMatch(/if \(failed\) return null/);
  });
});
