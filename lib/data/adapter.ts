import "server-only";
import { readFile } from "node:fs/promises";
import { after } from "next/server";
import path from "node:path";
import { ApiError, type ApiErrorKind } from "./keys";
import { datasetInfo, hasEnv } from "./registry";
import { deepDecodeEntities } from "./text";
import type { DataMode, Dataset, SourceMeta } from "./types";

/**
 * 공통 어댑터 규칙 (SPEC 3.1):
 *   fetchLive() → normalize() → 실패 시 data/processed/<key>.json → 그것도 없으면 data/fixtures/<key>.json
 * 모든 결과에 source { dataset, provider, url, fetchedAt, mode } 를 붙인다.
 */
export interface AdapterSpec<Raw, T> {
  key: string;
  /** 실시간 호출 (환경변수 없으면 호출하지 않음) */
  fetchLive?: () => Promise<Raw>;
  normalize?: (raw: Raw) => T[];
  /** 메모리 캐시 TTL(초) */
  ttl?: number;
  /** true: 캐시가 없거나 만료돼도 기다리지 않고 저장본(data/processed)을 바로 돌려주고, 실시간 호출은 뒤에서 갱신 (느린 API용). 생략하면 BACKGROUND_KEYS 기준 */
  background?: boolean;
  /** 스냅샷(data/processed/<key>.json)에 함께 적을 부가 정보 — 다음 실시간 호출이 처음부터 다시 알아내지 않아도 되는 값(예: 유실물 totalCount, D-078) */
  snapshotMeta?: () => Record<string, unknown>;
}

export interface AdapterStatus {
  key: string;
  mode: DataMode | "none";
  count: number;
  checkedAt: string;
  liveError?: string;
  errorKind?: ApiErrorKind | "other";
  latencyMs?: number;
}

type Envelope<T> = { items: T[]; fetchedAt?: string; note?: string };

/**
 * 저장본을 먼저 보여 주고 실시간은 뒤에서 받는 데이터(유실물·생활체육 화면).
 * 서버리스(Vercel)는 인스턴스마다 메모리 캐시가 비어 첫 요청이 실시간 응답을 기다렸다:
 *   스포츠센터 20초, 유실물 15초(타임아웃 뒤 결국 저장본), 도서 4초, 강좌 3종 2.5초(행 수 초과로 결국 저장본) → 화면 15~25초.
 * 모두 data/processed 저장본이 있어 바로 보여 줄 수 있다. 주차·지하철·날씨처럼 지금 값이 중요한 데이터는 넣지 않는다.
 */
const BACKGROUND_KEYS = new Set([
  "lostItems",
  "sportsCenter",
  "library",
  "pool",
  "soccer",
  "skating",
  "skatingEvents",
  "poolCourses",
  "bundangCourses",
  "ilsanCourses",
  "sportsCourses",
  "sportsEvents",
  "sportsItems",
  "nearbyFacilities",
  "publicParking",
  // 홈 첫 로딩(3초) 원인: 올팍소식 6.3초, 운영현황 5.7초(늘 응답 형식 이상 → 샘플), 공연정보(KSCperf, 2024-11 이후 갱신 없음) 2.4초, 공지 1.3초
  "news",
  "operations",
  "events",
  "notices",
  // 2026-12-01: 게시판형 응답을 Next 데이터 캐시에 넣지 않게 되면서(키가 든 주소가 경고 로그에 남는 문제) 처음 뜬 인스턴스가
  // 분당 1.5초·일산 1.2초를 기다리게 된다 → 다른 게시판형과 같이 저장본을 먼저 보여 주고 뒤에서 갱신한다
  "bundang",
  "ilsan",
]);

/** 응답을 보낸 뒤에도 실시간 갱신이 끝날 때까지 서버리스 함수를 살려 둔다(Vercel waitUntil). 요청 밖(스크립트)에선 무시 */
function keepAlive(p: Promise<unknown>) {
  try {
    after(() =>
      p.then(
        () => undefined,
        () => undefined,
      ),
    );
  } catch {
    /* 요청 범위 밖 */
  }
}

const memo = new Map<string, { at: number; data: Dataset<unknown> }>();
const statuses = new Map<string, AdapterStatus>();

async function readJson<T>(rel: string): Promise<Envelope<T> | null> {
  try {
    const txt = await readFile(
      path.join(/* turbopackIgnore: true */ process.cwd(), rel),
      "utf8",
    );
    const j = JSON.parse(txt);
    const env: Envelope<T> = Array.isArray(j) ? { items: j } : j;
    // 원천 문자열의 HTML 엔티티(&gt; &lt; &#x27; &quot; …)를 글자로 — 화면·도구·챗봇이 모두 이 값을 쓴다(F-12). 파일은 바꾸지 않는다
    return { ...env, items: deepDecodeEntities(env.items ?? []) };
  } catch {
    return null;
  }
}

export function createAdapter<Raw, T>(spec: AdapterSpec<Raw, T>) {
  const info = datasetInfo(spec.key);
  const ttl = (spec.ttl ?? 3600) * 1000;
  const background = spec.background ?? BACKGROUND_KEYS.has(spec.key);

  const meta = (
    mode: DataMode,
    fetchedAt: string,
    note?: string,
  ): SourceMeta => ({
    key: info.key,
    dataset: info.nameKo,
    provider: info.provider,
    url: info.url,
    fetchedAt,
    mode,
    note,
  });

  let refreshing: Promise<Dataset<T>> | null = null;

  /** 실시간 갱신 시작(이미 진행 중이면 그것을 함께 기다림) */
  function refresh(): Promise<Dataset<T>> {
    if (!refreshing) {
      refreshing = loadFresh().finally(() => (refreshing = null));
      keepAlive(refreshing);
    }
    return refreshing;
  }

  async function load(): Promise<Dataset<T>> {
    const hit = memo.get(spec.key);
    if (hit && Date.now() - hit.at < ttl) return hit.data as Dataset<T>;
    if (!background) return refresh();
    void refresh();
    if (hit) return hit.data as Dataset<T>; // 만료된 캐시를 먼저 보여 주고 뒤에서 갱신
    const processed = await readJson<T>(`data/processed/${spec.key}.json`);
    if (processed && processed.items.length)
      return {
        items: processed.items,
        source: meta(
          "file",
          processed.fetchedAt ?? new Date().toISOString(),
          processed.note,
        ),
      };
    // 저장본이 없으면 샘플을 먼저(출처에 '예시'로 표시) — 실시간이 되면 다음 요청부터 바뀐다
    const fixture = await readJson<T>(`data/fixtures/${spec.key}.json`);
    if (fixture && fixture.items.length)
      return {
        items: fixture.items,
        source: meta(
          "fixture",
          fixture.fetchedAt ?? new Date().toISOString(),
          fixture.note,
        ),
      };
    return refresh(); // 저장본·샘플 모두 없으면 기다린다
  }

  async function loadFresh(): Promise<Dataset<T>> {
    let liveError: string | undefined;
    let errorKind: AdapterStatus["errorKind"];
    let latencyMs: number | undefined;
    // 평가·재현용: OLPARK_OFFLINE=1 이면 실시간을 부르지 않고 저장본(없으면 샘플)만 쓴다(scripts/eval-chat.ts)
    const offline = process.env.OLPARK_OFFLINE === "1";
    if (offline) {
      liveError = "offline";
      errorKind = "other";
    } else if (spec.fetchLive && spec.normalize && hasEnv(info)) {
      const t0 = Date.now();
      try {
        const raw = await spec.fetchLive();
        const items = deepDecodeEntities(spec.normalize(raw));
        latencyMs = Date.now() - t0;
        if (items.length > 0) {
          const data: Dataset<T> = {
            items,
            source: meta("live", new Date().toISOString()),
          };
          return remember(data, { latencyMs });
        }
        liveError = "empty response";
        errorKind = "bad-response";
      } catch (e) {
        latencyMs = Date.now() - t0;
        liveError = e instanceof Error ? e.message : String(e);
        errorKind = e instanceof ApiError ? e.kind : "other";
      }
    } else if (spec.fetchLive && !hasEnv(info)) {
      liveError = "키 없음";
      errorKind = "no-key";
    }

    const processed = await readJson<T>(`data/processed/${spec.key}.json`);
    if (processed && processed.items.length) {
      const data: Dataset<T> = {
        items: processed.items,
        source: meta(
          "file",
          processed.fetchedAt ?? new Date().toISOString(),
          processed.note,
        ),
      };
      return remember(data, { liveError, errorKind, latencyMs });
    }
    const fixture = await readJson<T>(`data/fixtures/${spec.key}.json`);
    const data: Dataset<T> = {
      items: fixture?.items ?? [],
      source: meta(
        "fixture",
        fixture?.fetchedAt ?? new Date().toISOString(),
        fixture?.note,
      ),
    };
    return remember(data, { liveError, errorKind, latencyMs });
  }

  function remember(
    data: Dataset<T>,
    extra: {
      liveError?: string;
      errorKind?: AdapterStatus["errorKind"];
      latencyMs?: number;
    },
  ) {
    memo.set(spec.key, { at: Date.now(), data });
    statuses.set(spec.key, {
      key: spec.key,
      mode: data.items.length ? data.source.mode : "none",
      count: data.items.length,
      checkedAt: new Date().toISOString(),
      ...extra,
    });
    return data;
  }

  /**
   * 상태 점검용(/developers·운영자 품질 리포트): 저장본을 먼저 주는 데이터도 실시간 확인을 최대 maxWaitMs 기다려
   * '실시간/저장본' 표시가 실제 호출 결과를 반영하게 한다. 시간 안에 안 끝나면 지금 가진 값(load)을 준다.
   */
  async function loadChecked(maxWaitMs = 8000): Promise<Dataset<T>> {
    const hit = memo.get(spec.key);
    if (hit && Date.now() - hit.at < ttl) return hit.data as Dataset<T>;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<null>(
      (r) => (timer = setTimeout(() => r(null), maxWaitMs)),
    );
    const got = await Promise.race([refresh(), timeout]);
    clearTimeout(timer);
    return got ?? load();
  }

  return { key: spec.key, info, load, loadChecked, loadFresh, snapshotMeta: spec.snapshotMeta }; // loadFresh: 캐시·저장본을 건너뛰고 실시간으로 받기(스냅샷 스크립트용)
}

export function getStatuses(): AdapterStatus[] {
  return [...statuses.values()];
}

/** 화면 렌더가 기다리는(배경이 아닌) 외부 호출의 기본 타임아웃(ms). 넘으면 저장본·샘플로 넘어가고 출처에 그 모드를 표시한다(D-073) */
export const FOREGROUND_TIMEOUT_MS = 2500;
/** 저장본을 먼저 보여 주고 뒤에서 갱신하는 데이터인가(이런 호출은 더 긴 타임아웃을 써도 화면을 막지 않는다) */
export const isBackground = (key: string) => BACKGROUND_KEYS.has(key);

/** 타임아웃이 있는 fetch(기본 2.5초 — 화면이 기다리는 호출 기준. 배경 갱신은 timeoutMs 를 길게 넘긴다) */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit & { timeoutMs?: number; revalidate?: number } = {},
) {
  const { timeoutMs = FOREGROUND_TIMEOUT_MS, revalidate, ...rest } = init;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...rest,
      signal: ctrl.signal,
      ...(revalidate !== undefined
        ? { next: { revalidate } }
        : { cache: "no-store" }),
    } as RequestInit);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}
