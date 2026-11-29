import { odcloudAdapter } from "../odcloudAdapter";
import type { BoardPost } from "../types";

/**
 * data.go.kr 파일데이터 'hotNews' — 실시간: odcloud 자동변환 API(DATA_GO_KR_KEY, page/perPage/serviceKey)
 * 폴백: data/processed/hotNews.json (scripts/process-raw.ts, CSV 원본) → data/fixtures. 필드·검증 결과: docs/datasets/hotNews.md
 */
export const hotNews = odcloudAdapter<BoardPost>("hotNews", { ttl: 3600 }); // 홈 공지(핫뉴스)는 1시간(D-073)
