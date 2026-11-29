import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 외부 API 가 응답하지 않을 때(D-073): 화면이 멈추지 않고 타임아웃 안에 저장본·샘플로 넘어가며, 출처 mode 가 실제 쓴 데이터대로인지.
 * fetch 를 가짜로 바꿔 '끝나지 않는 응답'을 만든다(네트워크 호출 없음).
 */
const realFetch = globalThis.fetch;
const hang = (init?: RequestInit) =>
  new Promise<Response>((_, rej) => {
    const sig = init?.signal;
    const abort = () => rej(new DOMException("The operation was aborted.", "AbortError"));
    if (sig?.aborted) abort();
    sig?.addEventListener("abort", abort);
  });

beforeEach(() => {
  process.env.DATA_GO_KR_KEY ||= "test-key-for-timeout"; // 키가 있어야 실시간 경로로 들어간다(가짜 fetch 라 실제 호출 없음)
  delete process.env.OLPARK_OFFLINE;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  vi.restoreAllMocks();
});

describe("외부 API 타임아웃 → 대체 경로(D-073)", () => {
  it("fetchWithTimeout 은 기본 2.5초 안에 끊는다", async () => {
    globalThis.fetch = vi.fn((_u: string | URL | Request, init?: RequestInit) => hang(init)) as typeof fetch;
    const { fetchWithTimeout, FOREGROUND_TIMEOUT_MS } = await import("@/lib/data/adapter");
    expect(FOREGROUND_TIMEOUT_MS).toBe(2500);
    const t0 = Date.now();
    await expect(fetchWithTimeout("https://example.invalid/slow", { timeoutMs: 200 })).rejects.toThrow();
    expect(Date.now() - t0).toBeLessThan(1000);
  });

  it("어댑터: 실시간이 끝나지 않으면 타임아웃 뒤 저장본(mode=file)을 주고 상태에 실패를 남긴다", async () => {
    globalThis.fetch = vi.fn((_u: string | URL | Request, init?: RequestInit) => hang(init)) as typeof fetch;
    const { createAdapter, fetchWithTimeout, getStatuses } = await import("@/lib/data/adapter");
    const a = createAdapter<unknown[], unknown>({
      key: "faq", // 저장본 data/processed/faq.json 이 있는 데이터
      ttl: 1,
      background: false,
      fetchLive: async () => (await fetchWithTimeout("https://example.invalid/faq", { timeoutMs: 300 })).json(),
      normalize: (raw) => raw,
    });
    const t0 = Date.now();
    const r = await a.loadFresh();
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(r.source.mode).toBe("file");
    expect(r.items.length).toBeGreaterThan(0);
    const st = getStatuses().find((s) => s.key === "faq");
    expect(st?.mode).toBe("file");
    expect(st?.liveError).toBeTruthy();
  });

  it("날씨: 기상청이 응답하지 않아도 Open-Meteo 가 오면 2.5초 안에 live(Open-Meteo)로 답한다", async () => {
    globalThis.fetch = vi.fn((u: string | URL | Request, init?: RequestInit) => {
      const url = String(u);
      if (url.includes("api.open-meteo.com"))
        return Promise.resolve(
          new Response(
            JSON.stringify({
              current: { temperature_2m: 3.2, weather_code: 1, wind_speed_10m: 8 },
              hourly: { time: ["2026-11-30T15:00"], temperature_2m: [3], precipitation_probability: [10], precipitation: [0], weather_code: [1] },
              daily: { time: ["2026-11-30"], temperature_2m_max: [6], temperature_2m_min: [-1], precipitation_probability_max: [10], weather_code: [1] },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
        );
      return hang(init); // 기상청(data.go.kr)은 끝나지 않는다
    }) as typeof fetch;
    const { loadWeather } = await import("@/lib/data/weather");
    const t0 = Date.now();
    const w = await loadWeather();
    expect(Date.now() - t0).toBeLessThan(3200);
    expect(w?.source.mode).toBe("live");
    expect(w?.source.key).toBe("openMeteo");
    expect(w?.data.now?.temp).toBe(3.2);
  });
});
