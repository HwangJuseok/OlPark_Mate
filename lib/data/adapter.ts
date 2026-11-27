import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ApiError, type ApiErrorKind } from "./keys";
import { datasetInfo, hasEnv } from "./registry";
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
  /** true: 캐시가 없거나 만료돼도 기다리지 않고 저장본(data/processed)을 바로 돌려주고, 실시간 호출은 뒤에서 갱신 (느린 API용) */
  background?: boolean;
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

const memo = new Map<string, { at: number; data: Dataset<unknown> }>();
const statuses = new Map<string, AdapterStatus>();


async function readJson<T>(rel: string): Promise<Envelope<T> | null> {
  try {
    const txt = await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), rel), "utf8");
    const j = JSON.parse(txt);
    return Array.isArray(j) ? { items: j } : j;
  } catch {
    return null;
  }
}

export function createAdapter<Raw, T>(spec: AdapterSpec<Raw, T>) {
  const info = datasetInfo(spec.key);
  const ttl = (spec.ttl ?? 3600) * 1000;

  const meta = (mode: DataMode, fetchedAt: string, note?: string): SourceMeta => ({
    key: info.key,
    dataset: info.nameKo,
    provider: info.provider,
    url: info.url,
    fetchedAt,
    mode,
    note,
  });

  let refreshing: Promise<Dataset<T>> | null = null;

  async function load(): Promise<Dataset<T>> {
    const hit = memo.get(spec.key);
    if (hit && Date.now() - hit.at < ttl) return hit.data as Dataset<T>;
    if (!spec.background) return loadFresh();
    refreshing ??= loadFresh().finally(() => (refreshing = null));
    if (hit) return hit.data as Dataset<T>; // 만료된 캐시를 먼저 보여 주고 뒤에서 갱신
    const processed = await readJson<T>(`data/processed/${spec.key}.json`);
    if (processed && processed.items.length) return { items: processed.items, source: meta("file", processed.fetchedAt ?? new Date().toISOString(), processed.note) };
    return refreshing; // 저장본도 없으면 기다린다
  }

  async function loadFresh(): Promise<Dataset<T>> {
    let liveError: string | undefined;
    let errorKind: AdapterStatus["errorKind"];
    let latencyMs: number | undefined;
    if (spec.fetchLive && spec.normalize && hasEnv(info)) {
      const t0 = Date.now();
      try {
        const raw = await spec.fetchLive();
        const items = spec.normalize(raw);
        latencyMs = Date.now() - t0;
        if (items.length > 0) {
          const data: Dataset<T> = { items, source: meta("live", new Date().toISOString()) };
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
        source: meta("file", processed.fetchedAt ?? new Date().toISOString(), processed.note),
      };
      return remember(data, { liveError, errorKind, latencyMs });
    }
    const fixture = await readJson<T>(`data/fixtures/${spec.key}.json`);
    const data: Dataset<T> = {
      items: fixture?.items ?? [],
      source: meta("fixture", fixture?.fetchedAt ?? new Date().toISOString(), fixture?.note),
    };
    return remember(data, { liveError, errorKind, latencyMs });
  }

  function remember(data: Dataset<T>, extra: { liveError?: string; errorKind?: AdapterStatus["errorKind"]; latencyMs?: number }) {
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

  return { key: spec.key, info, load, loadFresh }; // loadFresh: 캐시·저장본을 건너뛰고 실시간으로 받기(스냅샷 스크립트용)
}

export function getStatuses(): AdapterStatus[] {
  return [...statuses.values()];
}

/** 타임아웃이 있는 fetch */
export async function fetchWithTimeout(url: string, init: RequestInit & { timeoutMs?: number; revalidate?: number } = {}) {
  const { timeoutMs = 7000, revalidate, ...rest } = init;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...rest,
      signal: ctrl.signal,
      ...(revalidate !== undefined ? { next: { revalidate } } : { cache: "no-store" }),
    } as RequestInit);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}
