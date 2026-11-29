import { describe, expect, it } from "vitest";
import { distanceKm, PARK_CENTER } from "@/lib/data/adapters/nearbyFacilities";
import { parseLostEntries } from "@/lib/data/lostParse";
import { maskPII } from "@/lib/data/mask";
import { venueAccessIsStub } from "@/lib/data/venueAccess";

describe("개인정보 가리기(유실물)", () => {
  it("휴대폰·전화·이메일·주민번호·카드번호·이름을 가린다", () => {
    const s = maskPII("연락처 010-1234-5678, 02-123-4567, hong@example.com, 900101-1234567, 카드 1234-5678-9012-3456, 성명: 홍길동")!;
    expect(s).not.toMatch(/1234-5678(?!-)/);
    expect(s).toContain("010-****-****");
    expect(s).toContain("0**-****-****");
    expect(s).toContain("***@***");
    expect(s).toContain("******-*******");
    expect(s).toContain("1234-****-****-3456");
    expect(s).toContain("성명 홍**");
    expect(s).not.toContain("홍길동");
  });
  it("빈 값은 그대로", () => expect(maskPII(undefined)).toBeUndefined());
});

describe("유실물 공고 본문 → 물건 목록", () => {
  // 실제 공고 형식(lib/data/lostParse.ts 주석의 예)
  const body =
    "(평화의 광장 안내센터) 습득물 공고 접수일자 품 명 수 량 습득장소 형상 · 모양 · 색채 · 품질 · 특징 등 비 고 " +
    "2024/10/20 카드지갑 1 소마미술관 부근 상호명, 색상, 형태 등으로 확인 가능 " +
    "2024/10/23 머니클립 1 공원 내 상호명, 색상, 성함 등으로 확인 가능 연락완료 ※평화의 광장 습득물은 안내센터로 문의";
  it("날짜마다 한 줄, 수량·장소·확인 방법·연락 여부", () => {
    const e = parseLostEntries(body);
    expect(e).toHaveLength(2);
    expect(e[0]).toMatchObject({ date: "2024-10-20", item: "카드지갑", qty: 1, place: "소마미술관 부근" });
    expect(e[0].contacted).toBeFalsy();
    expect(e[1]).toMatchObject({ date: "2024-10-23", item: "머니클립", contacted: true });
  });
});

describe("공원 근처 체육시설 거리", () => {
  it("공원 가운데는 0km, 올림픽공원 테니스경기장(실제 좌표)은 약 0.7km", () => {
    expect(distanceKm(PARK_CENTER.lat, PARK_CENTER.lon)).toBeCloseTo(0, 5);
    expect(distanceKm(37.51365159973989, 127.12822171396188)).toBeGreaterThan(0.6);
    expect(distanceKm(37.51365159973989, 127.12822171396188)).toBeLessThan(0.8);
  });
});

describe("지난 자료 판단·본문 정리", () => {
  it("제목에 적힌 가장 최근 연도가 작년보다 이전이면 지난 자료", async () => {
    const { archiveYear } = await import("@/lib/data/freshness");
    expect(archiveYear(["스케이트 강습 1회차(2015. 1. 5 ~ 9)", "설 이벤트 안내"], "2026-11-28")).toBe(2015);
    expect(archiveYear(["2025년 유아체능단 입학설명회", "11월 등록 안내"], "2026-11-28")).toBeUndefined();
    expect(archiveYear(["연도 없는 공지"], "2026-11-28")).toBeUndefined();
  });
  it("꺾쇠 속 한글 제목은 남기고 HTML 태그만 지운다", async () => {
    const { htmlToText } = await import("@/lib/data/kcisa");
    expect(htmlToText("지속적인 성장과 발전을 위한 &lt;신규사업 아이디어 공모&gt;")).toBe("지속적인 성장과 발전을 위한 <신규사업 아이디어 공모>");
    expect(htmlToText("&lt;p style=<DQ>a<DQ>&gt;본문&lt;/p&gt;")).toBe("본문");
  });
});

describe("공지 본문 이미지", () => {
  it("상대 경로 이미지는 누리집 주소로, 옛 경로는 버린다", async () => {
    const { bodyImage } = await import("@/lib/data/kcisa");
    expect(bodyImage('&lt;img alt=&quot;한파&quot; src=&quot;/html/a1/img/1.jpg&quot;&gt;')).toEqual({ src: "https://www.ksponco.or.kr/html/a1/img/1.jpg", alt: "한파" });
    expect(bodyImage('<img src="/utl/web/imageSrc.do?path=1">').src).toBeUndefined();
    expect(bodyImage("글만 있는 본문")).toEqual({});
  });
});

describe("근처 공영주차장 추천", () => {
  it("실시간 빈자리가 0인 곳은 빼고 앞에서부터", async () => {
    const { pickPublicLots } = await import("@/lib/tools/parking");
    const lot = (id: string, free?: number) => ({ id, name: id, addr: "", total: 100, free, paid: true });
    expect(pickPublicLots([lot("a", 0), lot("b"), lot("c", 5), lot("d", 9)], 2).map((l) => l.id)).toEqual(["b", "c"]);
  });
});

describe("공영주차장 저장본", () => {
  it("송파구 파일과 합친 목록: 가까운 순, 20면 이상, 3km 안, 이름 중복 없음", async () => {
    const { readFileSync } = await import("node:fs");
    const lots = JSON.parse(readFileSync("data/processed/publicParking.json", "utf8")).items as { name: string; total: number; distanceKm?: number }[];
    expect(lots.length).toBeGreaterThan(5);
    expect(lots[0].name).toBe("위례성길"); // 방이동 12, 0.6km
    for (const l of lots) {
      expect(l.total).toBeGreaterThanOrEqual(20);
      if (l.distanceKm !== undefined) expect(l.distanceKm).toBeLessThanOrEqual(3);
    }
    const names = lots.map((l) => l.name.replace(/\s*\((구|시)\)$/, ""));
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("옛 글 하나씩 빼기", () => {
  it("제목 연도가 작년보다 이전이면 빼고, 연도가 없거나 작년·올해면 둔다", async () => {
    const { withoutOldPosts } = await import("@/lib/data/freshness");
    const t = (title: string) => ({ title });
    const kept = withoutOldPosts([t("2013년 청소년 겨울방학특강"), t("2025년 3월 회원모집"), t("동절기 운영시간 안내"), t("2020~2021시즌 미운영 알림"), t("2026 신규 강좌")], "2026-11-28");
    expect(kept.map((p) => p.title)).toEqual(["2025년 3월 회원모집", "동절기 운영시간 안내", "2026 신규 강좌"]);
  });
});

// TMAP 저장본은 공개 저장소에 없다(D-072). 공개 대체 파일(stub)만 있으면 이 묶음은 건너뛰고 그 사실을 출력한다
if (venueAccessIsStub) console.log("TMAP 저장본 없음(비공개) → '역에서 공연장까지 저장본' 테스트 1건 건너뜀");
describe.skipIf(venueAccessIsStub)("역에서 공연장까지 저장본", () => {
  it("공연장 7곳 모두 좌표·도보 경로가 있고 값이 그럴듯하다", async () => {
    const { venueAccess, TRANSIT_HOME } = await import("@/lib/data/venueAccess");
    for (const id of ["kspodome", "arena", "olympichall", "muselive", "woori", "lawn88", "waterstage"]) {
      const a = venueAccess(id)!;
      expect(a.routes.length).toBeGreaterThan(0);
      for (const r of a.routes) {
        expect(r.timeMin).toBeGreaterThanOrEqual(1);
        expect(r.timeMin).toBeLessThan(40);
      }
    }
    expect(venueAccess("kspodome")!.routes[0].station).toBe("올림픽공원");
    expect(Object.keys(TRANSIT_HOME).length).toBeGreaterThanOrEqual(3);
  });
});
