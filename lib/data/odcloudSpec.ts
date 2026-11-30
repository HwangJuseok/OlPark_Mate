/**
 * data.go.kr 파일데이터 → 공공데이터활용지원센터 자동변환 API (api.odcloud.kr)
 * 확인(실제 호출·Swagger): GET https://api.odcloud.kr/api/{데이터ID}/v1/{uddi}?page=&perPage=&serviceKey=
 *   응답 {currentCount, data[], matchCount, page, perPage, totalCount}, data 의 키 = CSV 원본 헤더(한글)
 *   Swagger: https://infuser.odcloud.kr/oas/docs?namespace={데이터ID}/v1 — 파일 버전마다 uddi 가 다르며 summary 끝에 YYYYMMDD
 * 이 모듈은 서버·스크립트 공용(server-only 아님).
 */
import { ApiError } from "./keys";
export const ODCLOUD_DATASETS: Record<string, string> = {
  faq: "15089962",
  eventsEn: "15149169",
  skatingEvents: "15090719",
  sportsEvents: "15098997",
  lawn: "15143220",
  parkingCongestion: "15164156",
  poolCourses: "15101610",
  sportsCourses: "15110953",
  bundangCourses: "15118652",
  ilsanCourses: "15114776",
  monthlyParking: "15131671",
  hotNews: "15090715",
  sportsItems: "15144839",
  facilities: "15089799",
  realistic: "15127487",
  inout: "15138735",
};

export interface OdcloudSpec {
  uddi: string;
  summary: string;
  versions: number;
}

const specCache = new Map<string, OdcloudSpec>();

/** Swagger 에서 가장 최신(요약 끝 날짜가 큰) 버전의 uddi 선택 */
export async function resolveOdcloud(pk: string, timeoutMs = 2500): Promise<OdcloudSpec> {
  const hit = specCache.get(pk);
  if (hit) return hit;
  // Swagger 문서는 작고(2KB) 키가 없는 URL 이라 Next 데이터 캐시(하루)에 넣어 인스턴스 사이에 공유한다(D-077). Next 밖(스크립트)에서는 무시된다
  const r = await fetch(`https://infuser.odcloud.kr/oas/docs?namespace=${pk}/v1`, { signal: AbortSignal.timeout(timeoutMs), next: { revalidate: 86400 } } as RequestInit);
  if (!r.ok) throw new Error(`swagger HTTP ${r.status}`);
  const j = (await r.json()) as { paths: Record<string, { get?: { summary?: string } }> };
  const list = Object.entries(j.paths).map(([p, v]) => ({ uddi: p.split("/").pop()!, summary: v.get?.summary ?? "" }));
  if (!list.length) throw new Error("swagger has no paths");
  const date = (s: string) => s.match(/(\d{8})\s*$/)?.[1] ?? "0";
  list.sort((a, b) => date(b.summary).localeCompare(date(a.summary)));
  const spec = { ...list[0], versions: list.length };
  specCache.set(pk, spec);
  return spec;
}

/** 전 페이지 수집 (perPage 최대 1000 으로 사용) */
export async function fetchOdcloudAll(pk: string, key: string, opts: { perPage?: number; maxRows?: number; timeoutMs?: number; revalidate?: number } = {}) {
  const timeoutMs = opts.timeoutMs ?? 2500; // 화면이 기다리는 호출 기준(D-073). 배경 어댑터는 길게 넘긴다
  const spec = await resolveOdcloud(pk, timeoutMs);
  const perPage = opts.perPage ?? 1000;
  const rows: Record<string, unknown>[] = [];
  let total = Infinity;
  for (let page = 1; rows.length < Math.min(total, opts.maxRows ?? Infinity); page++) {
    const u = `https://api.odcloud.kr/api/${pk}/v1/${spec.uddi}?page=${page}&perPage=${perPage}&serviceKey=${encodeURIComponent(key)}`;
    let r: Response;
    try {
      // revalidate 가 있으면 Next 데이터 캐시(인스턴스 간 공유). 큰 응답(2MB 초과)은 캐시에 못 들어가고 Next 가 키가 든 URL 을 경고 로그에 남기므로, 어댑터는 작은 데이터셋에만 넘긴다(D-077)
      r = await fetch(u, { signal: AbortSignal.timeout(timeoutMs), ...(opts.revalidate !== undefined ? { next: { revalidate: opts.revalidate } } : { cache: "no-store" as const }) } as RequestInit);
    } catch {
      throw new ApiError("no-response", "응답 없음(타임아웃)");
    }
    if (r.status === 401) throw new ApiError("key-error", "키오류(401: 유효하지 않은 인증키 — 해당 데이터 활용신청 필요)");
    if (!r.ok) throw new ApiError(r.status >= 500 ? "no-response" : "bad-response", `HTTP ${r.status}`);
    const j = (await r.json()) as { totalCount: number; data: Record<string, unknown>[] };
    total = j.totalCount;
    rows.push(...(j.data ?? []));
    if (!j.data?.length) break;
    // 행 수 상한을 넘는 데이터셋(강좌 3종: 8,238·13,466·18,036행)은 첫 페이지의 totalCount 로 바로 알 수 있다 → 나머지 페이지를 받지 않는다(실측 5~8회 호출·5.7MB → 1회, D-077)
    if (opts.maxRows && total > opts.maxRows) break;
  }
  return { rows, spec, total };
}
