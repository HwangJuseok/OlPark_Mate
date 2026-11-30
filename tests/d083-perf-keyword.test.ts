import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * D-083: 한국문화정보원 외_공연정보(통합)(API_CCA_144)는 keyword(연계기관명) 인자로 한국체육산업개발(주) 연계분만 받는다.
 * 명세: numOfRows·pageNo 외 조건이 있으면 빈 값이라도 &keyword= 를 넣어 호출.
 */
describe("KCISA 요청 쿼리의 keyword 인자", () => {
  it("keyword 가 없으면 보내지 않는다(다른 데이터의 요청은 그대로)", async () => {
    const { kcisaQuery } = await import("@/lib/data/kcisa");
    expect(kcisaQuery("k", { numOfRows: 10, pageNo: 2 })).toBe("serviceKey=k&numOfRows=10&pageNo=2");
  });

  it("빈 값이면 &keyword= 를 그대로 붙인다", async () => {
    const { kcisaQuery } = await import("@/lib/data/kcisa");
    expect(kcisaQuery("k", { keyword: "" })).toBe("serviceKey=k&numOfRows=100&pageNo=1&keyword=");
  });

  it("한글·괄호는 인코딩한다", async () => {
    const { kcisaQuery } = await import("@/lib/data/kcisa");
    const qs = kcisaQuery("k", { numOfRows: 1000, keyword: "한국체육산업개발(주)" });
    expect(qs).toBe(`serviceKey=k&numOfRows=1000&pageNo=1&keyword=${encodeURIComponent("한국체육산업개발(주)")}`);
    expect(new URLSearchParams(qs).get("keyword")).toBe("한국체육산업개발(주)");
  });
});

describe("perf 어댑터", () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
    vi.unstubAllEnvs();
  });

  const item = (inst: string, id: string, title: string, period: string) =>
    `<item><CNTC_INSTT_NM>${inst}</CNTC_INSTT_NM><LOCAL_ID>${id}</LOCAL_ID><TITLE>${title}</TITLE><PERIOD>${period}</PERIOD><SPATIAL_COVERAGE>KSPO DOME</SPATIAL_COVERAGE><DURATION>120분</DURATION></item>`;

  it("keyword=한국체육산업개발(주) 로 한 번만 호출하고, 다른 기관 항목이 섞여 와도 걸러 낸다", async () => {
    vi.stubEnv("OLPARK_OFFLINE", "");
    vi.stubEnv("KCISA_KEY_PERF", "test-key-not-real");
    const urls: string[] = [];
    globalThis.fetch = (async (url: string) => {
      urls.push(url);
      return new Response(
        `<response><header><resultCode>0000</resultCode></header><body><totalCount>59124</totalCount><items>${item("한국체육산업개발(주)", "B0445186", "공연 가", "20261218 20261220")}${item("예술의전당", "X1", "다른 기관 공연", "20261218 20261218")}${item("한국체육산업개발(주)", "B044100", "주간행사 계획(3.7-3.13)", "20110307 20110313")}${item("한국체육산업개발(주)", "B0445000", "2025 공연", "20251220 20251221")}</items></body></response>`,
        { status: 200 },
      );
    }) as typeof fetch;
    const { perf, PERF_KEYWORD } = await import("@/lib/data/adapters/perf");
    const r = await perf.loadFresh();
    expect(urls).toHaveLength(1);
    const u = new URL(urls[0]);
    expect(u.pathname).toBe("/openapi/API_CCA_144/request");
    expect(u.searchParams.get("keyword")).toBe(PERF_KEYWORD);
    expect(u.searchParams.get("pageNo")).toBe("1");
    expect(r.source.mode).toBe("live");
    // 다른 기관 항목과 2024-11 이전 기록(KSCperf 가 맡음)은 빠지고, 2024-12 이후의 지난 공연은 남는다
    expect(r.items.map((e) => e.id)).toEqual(["B0445186", "B0445000"]);
    expect(r.items[0]).toMatchObject({ venue: "kspodome", startDate: "2026-12-18", endDate: "2026-12-20", runtimeMin: 120 });
  });

  it("공동 제공 데이터라 한국체육산업개발 데이터 수에서 빠지고, 출처는 공동 제공 기관으로 나온다", async () => {
    const { DATASETS, datasetInfo } = await import("@/lib/data/registry");
    const { sourceLine } = await import("@/lib/data/sourceLabel");
    const info = datasetInfo("perf");
    expect(info.tier).toBe("X");
    expect(info.nameKo).toBe("한국문화정보원 외_공연정보(통합)");
    const kspo = DATASETS.filter((d) => d.tier !== "X");
    expect(kspo).toHaveLength(37);
    expect(DATASETS.filter((d) => d.tier === "X")).toHaveLength(9);
    const src = { key: "perf", provider: info.provider, dataset: info.nameKo, mode: "live" };
    expect(sourceLine([src], "ko")).toBe("출처: 한국문화정보원 외 10개 기관(한국체육산업개발 포함), 한국문화정보원 외_공연정보(통합) [live]");
    for (const lang of ["en", "ja", "zh"] as const) {
      const line = sourceLine([src], lang);
      expect(line).toContain("(한국문화정보원 외_공연정보(통합))"); // 등록 이름은 괄호로 그대로
      expect(line).not.toContain("한국문화정보원 외 10개 기관"); // 기관명은 번역
    }
  });
});
