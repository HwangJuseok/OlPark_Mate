import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * 키가 든 요청 주소가 로그에 남지 않게(2026-12-01): Next 는 2MB 를 넘는 응답을 데이터 캐시에 넣지 못하면
 * "Failed to set fetch cache <주소 전체>" 경고를 남긴다. 게시판형(본문에 이미지가 내장될 수 있는) 응답은 Next 캐시를 쓰지 않는다.
 */
describe("게시판형 문화데이터광장 호출은 Next 데이터 캐시를 쓰지 않는다", () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
    vi.unstubAllEnvs();
  });

  it("boardAdapter 의 요청은 cache: no-store 이고 next.revalidate 가 없다", async () => {
    vi.stubEnv("OLPARK_OFFLINE", "");
    vi.stubEnv("KCISA_API_KEY", "test-key-not-real");
    const seen: RequestInit[] = [];
    globalThis.fetch = (async (_url: string, init: RequestInit) => {
      seen.push(init);
      return new Response(`<response><header><resultCode>0000</resultCode></header><body><totalCount>1</totalCount><items><item><title>공지</title><regDate>2026-11-30</regDate></item></items></body></response>`, { status: 200 });
    }) as typeof fetch;
    const { boardAdapter } = await import("@/lib/data/kcisaFactories");
    for (const key of ["ilsan", "bundang", "pool", "notices"]) {
      const r = await boardAdapter(key).loadFresh();
      expect(r.source.mode, key).toBe("live");
    }
    expect(seen).toHaveLength(4);
    for (const init of seen) {
      expect((init as { cache?: string }).cache).toBe("no-store");
      expect((init as { next?: unknown }).next).toBeUndefined();
    }
  });

  it("분당·일산 공지는 저장본을 먼저 보여 주는 배경 갱신 대상이다(처음 뜬 인스턴스가 기다리지 않게)", async () => {
    const { isBackground } = await import("@/lib/data/adapter");
    expect(isBackground("ilsan")).toBe(true);
    expect(isBackground("bundang")).toBe(true);
    expect(isBackground("parkingLive")).toBe(false);
  });
});
