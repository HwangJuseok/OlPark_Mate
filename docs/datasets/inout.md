# 올림픽공원 입출차 정보(2024-07, 215,528건) (`inout`)
- 등급 **S** · 제공 한국체육산업개발(주) · 유형 file · 최종수정일 2024-07-31
- 출처: https://www.data.go.kr/data/15138735/fileData.do
- 실시간: odcloud `https://api.odcloud.kr/api/15138735/v1/{uddi}` (Swagger 로 최신 uddi 선택) — serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})
- 키 환경변수: `DATA_GO_KR_KEY`
- 점검(2026-11-27): **file** → file 폴백 · 241건 · 최신 데이터 2025-12-07
- 활용: 공연 후 출차 패턴·출차 모델 학습(오프라인 집계)
## 확인한 필드
근거: odcloud 실제 응답 215,528건 전량

```
입차일, 입차일시, 출차일시 (예: {"입차일":"2024-07-01","입차일시":"2024-07-01 19:45","출차일시":"2024-07-01 19:48"})
```

## 응답 특이사항
- 기간 2024-07-01~31(한 달), 하루 평균 약 6,950건
- 출차일시 누락 0건, 24시간 초과 주차 310건
- 주차구역 컬럼 없음(설명상 구성 항목과 다름)
- scripts/fetch-inout.ts 로 수집(perPage 1000, 216회 호출)
어댑터: `lib/data/adapters/inout.ts`
