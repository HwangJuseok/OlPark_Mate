import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mapLimit } from "@/lib/data/concurrency";

/**
 * D-077 느린 API 수정: 동시 호출 제한 병렬 수집, odcloud 행 수 상한 조기 중단, 배경으로 옮긴 데이터의 저장본 우선. 네트워크 호출 없음(fetch 모킹).
 */
const realFetch = globalThis.fetch;
beforeEach(() => {
  process.env.DATA_GO_KR_KEY ||= "test-key-for-d077";
  delete process.env.OLPARK_OFFLINE;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  vi.restoreAllMocks();
});

describe("mapLimit — 동시 호출 수 제한 병렬 수집", () => {
  it("동시에 limit 개까지만 돌고, 결과는 입력 순서대로", async () => {
    let running = 0, peak = 0;
    const items = Array.from({ length: 11 }, (_, i) => i);
    const out = await mapLimit(items, 4, async (i) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, 5 + ((i * 7) % 11)));
      running--;
      return i * 2;
    });
    expect(peak).toBeLessThanOrEqual(4);
    expect(peak).toBeGreaterThan(1);
    expect(out).toEqual(items.map((i) => i * 2));
  });
  it("빈 목록·limit 1 도 동작한다", async () => {
    expect(await mapLimit([], 4, async (x: number) => x)).toEqual([]);
    expect(await mapLimit([3, 1, 2], 1, async (x) => x + 1)).toEqual([4, 2, 3]);
  });
  it("KOPIS 상세 호출 동시 수는 4 이하", async () => {
    const { KOPIS_CONCURRENCY } = await import("@/lib/data/adapters/kopis");
    expect(KOPIS_CONCURRENCY).toBeLessThanOrEqual(4);
  });
});

describe("odcloud — 행 수 상한을 넘는 데이터셋은 첫 페이지에서 멈춘다", () => {
  it("totalCount 가 maxRows 보다 크면 1페이지만 받고 끝낸다(이전엔 상한까지 5페이지)", async () => {
    const urls: string[] = [];
    globalThis.fetch = vi.fn(async (u: string | URL | Request) => {
      const url = String(u);
      urls.push(url);
      if (url.includes("infuser.odcloud.kr")) return new Response(JSON.stringify({ paths: { "/15101610/v1/uddi:a": { get: { summary: "수영장 강좌 20261124" } } } }), { headers: { "content-type": "application/json" } });
      const page = Number(new URL(url).searchParams.get("page"));
      return new Response(JSON.stringify({ totalCount: 8238, currentCount: 1000, page, perPage: 1000, data: Array.from({ length: 1000 }, (_, i) => ({ 강좌번호: `${page}-${i}` })) }), { headers: { "content-type": "application/json" } });
    }) as typeof fetch;
    const { fetchOdcloudAll } = await import("@/lib/data/odcloudSpec");
    const r = await fetchOdcloudAll("15101610", "k", { maxRows: 5000, timeoutMs: 1000 });
    expect(r.total).toBe(8238);
    expect(urls.filter((u) => u.includes("api.odcloud.kr")).length).toBe(1);
  });
  it("상한 안이면 전 페이지를 받는다", async () => {
    globalThis.fetch = vi.fn(async (u: string | URL | Request) => {
      const url = String(u);
      if (url.includes("infuser.odcloud.kr")) return new Response(JSON.stringify({ paths: { "/15149169/v1/uddi:b": { get: { summary: "영문 공연 20260921" } } } }), { headers: { "content-type": "application/json" } });
      const page = Number(new URL(url).searchParams.get("page"));
      const n = page === 1 ? 1000 : 286;
      return new Response(JSON.stringify({ totalCount: 1286, currentCount: n, page, perPage: 1000, data: Array.from({ length: n }, (_, i) => ({ 일련번호: `${page}-${i}` })) }), { headers: { "content-type": "application/json" } });
    }) as typeof fetch;
    const { fetchOdcloudAll } = await import("@/lib/data/odcloudSpec");
    const r = await fetchOdcloudAll("15149169", "k", { timeoutMs: 1000 });
    expect(r.rows.length).toBe(1286);
  });
});

describe("배경으로 옮긴 데이터는 저장본을 먼저 준다", () => {
  it("operations(운영현황)는 배경 갱신 대상이고, load() 는 실시간을 기다리지 않고 저장본·샘플을 바로 돌려준다", async () => {
    const { createAdapter, isBackground } = await import("@/lib/data/adapter");
    expect(isBackground("operations")).toBe(true); // 월회원(monthlyMembers)은 원천이 빈 응답뿐이라 데이터 목록에서 뺐다(D-082) — 같은 성질(배경·샘플)의 운영현황으로 확인
    expect(isBackground("sportsCenter")).toBe(true);
    expect(isBackground("parkingLive")).toBe(false); // 지금 값이 중요한 데이터는 옮기지 않는다
    // 실시간이 끝나지 않는 상황에서 load() 가 바로 돌아오는지(저장본 없음 → 샘플 fixture)
    let resolveLive: (() => void) | undefined;
    const a = createAdapter<unknown[], unknown>({
      key: "operations",
      ttl: 1,
      fetchLive: () => new Promise((r) => (resolveLive = () => r([]))),
      normalize: (raw) => raw,
    });
    const t0 = Date.now();
    const r = await a.load();
    expect(Date.now() - t0).toBeLessThan(500);
    expect(["file", "fixture"]).toContain(r.source.mode);
    expect(r.items.length).toBeGreaterThan(0);
    resolveLive?.();
  });
});
