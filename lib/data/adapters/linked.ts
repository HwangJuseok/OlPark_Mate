import { createAdapter } from "../adapter";
import type { LinkedRow } from "../types";

/**
 * 차량입출차·공연·날씨 연계 데이터 — api.kcisa.kr/openapi/API_CPM_009/request (KCISA_KEY_LINKED)
 * 실제 호출로 확인한 사항 (docs/datasets/linked.md)
 *  - 7,803건(2025-01-01~12-31 시간 단위), 호출 제한 5초당 1회
 *  - JSON 응답에선 DESCRIPTION 이 null → XML 로 수집해야 함
 *  - DESCRIPTION "주차대수:331,방문객:1655, 기온:-5.2, 풍향:2.5, 강수량:0.0, 습도:77,휴일:구정 연휴"
 *    TITLE "공연명:<공연1>\n, <공연2>\n,공연관람객수:5152"
 *  - 방문객 = 주차대수×3(평일) / ×5(주말·휴일) 로 100% 일치 → **추정치**, 화면·모델에서 사용하지 않음
 * 런타임은 data/processed/linked.json (scripts/fetch-linked.ts → process-linked.ts) 를 쓴다 (5초 제한으로 실시간 전량 호출 불가).
 */
export const linked = createAdapter<never, LinkedRow>({ key: "linked", ttl: 86400 });
