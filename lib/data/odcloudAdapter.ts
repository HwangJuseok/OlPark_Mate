import "server-only";
import { createAdapter, isBackground } from "./adapter";
import { FILE_NORMALIZERS } from "./fileNormalizers";
import { ApiError, dataGoKrKey } from "./keys";
import { fetchOdcloudAll } from "./odcloudSpec";
import { datasetInfo } from "./registry";

/**
 * data.go.kr 파일데이터 → odcloud 자동변환 API 실시간 어댑터.
 * live(odcloud) → file(data/processed, 월 1회 CSV 가공) → fixture.
 * 대용량(수천 행 이상) 강좌정보는 서버리스 응답 시간을 고려해 maxRows 이내만 실시간으로 받고 나머지는 파일 사용.
 */
export function odcloudAdapter<T>(key: string, opts: { ttl?: number; maxRows?: number } = {}) {
  const info = datasetInfo(key);
  const norm = FILE_NORMALIZERS[key];
  return createAdapter<Record<string, unknown>[], T>({
    key,
    ttl: opts.ttl ?? 86400,
    fetchLive: async () => {
      const k = dataGoKrKey();
      if (!k) throw new ApiError("no-key", "키 없음");
      // 화면이 기다리는 어댑터는 2.5초, 저장본을 먼저 주는 배경 어댑터는 변경 전과 같은 20초(큰 강좌 목록·행 수 초과 판정)
      // 행 수 상한이 없는 작은 데이터셋(실측 최대 2.4MB 미만, 대부분 100KB 안)은 Next 데이터 캐시에 넣어 인스턴스마다 처음 요청이 odcloud 를 기다리지 않게 한다(D-077)
      const { rows, total } = await fetchOdcloudAll(info.odcloud!, k, { maxRows: opts.maxRows, timeoutMs: isBackground(key) ? 20000 : 2500, revalidate: opts.maxRows ? undefined : (opts.ttl ?? 86400) });
      if (opts.maxRows && total > opts.maxRows) throw new ApiError("bad-response", `행 수(${total})가 실시간 상한(${opts.maxRows}) 초과 → 파일 사용`);
      return rows;
    },
    normalize: (rows) => norm(rows).items as T[],
  });
}
