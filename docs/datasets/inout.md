# 올림픽공원 입출차정보(전체구역, 2025) (`inout`)
- 등급: **S** · 제공: 한국체육산업개발(주) · 유형: link · 갱신주기: 실시간 · 최종 수정일: 2026-08-11
- 출처: https://www.data.go.kr/data/15159093/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/API_CPM_008/request`
- 스펙 확인 페이지: https://www.culture.go.kr/data/openapi/openapiView.do?id=659
- 요청 인자: serviceKey(필수), numOfRows, pageNo
- 현재 상태: **fixture** (KCISA_API_KEY 입력 시 live)
- 활용: 공연 후 출차 패턴 분석 (오프라인 집계)
## 확인한 필드
확인 근거: 문화데이터광장 상세 + data.go.kr 설명
```
TITLE, URL, LOCAL_ID, ISSUED_DATE, DESCRIPTION, SUB_DESCRIPTION, COLLECTED_DATE, REG_DT (설명상 구성: 입차일시, 출차일시, 입차일, 주차구역)
```

## 정규화 매핑
scripts/fetch-kcisa.ts 로 전체 수집 → scripts/build-exit-model.ts 에서 (입차일시, 출차일시, 주차구역) 사용

## 미확인(키 승인 후 검증 필요)
입차일시/출차일시가 DESCRIPTION·SUB_DESCRIPTION 중 어디에 어떤 형식으로 들어가는지. 장기주차는 출차일시 누락(설명에 명시).
어댑터: `lib/data/adapters/inout.ts`
