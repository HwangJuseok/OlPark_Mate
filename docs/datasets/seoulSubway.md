# 서울 지하철 실시간 도착정보 (`seoulSubway`)
- 등급: **X** · 제공: 서울특별시 · 유형: api
- 출처: https://data.seoul.go.kr/dataList/OA-12764/F/1/datasetView.do
- 엔드포인트: `http://swopenapi.seoul.go.kr/api/subway/{KEY}/json/realtimeStationArrival/0/10/{STATION}`
- 현재 상태: **—** (SEOUL_SUBWAY_API_KEY 또는 SEOUL_OPEN_API_KEY 입력 시 live)
- 활용: 귀가 플랜(지하철)
## 확인한 필드
(타 기관 데이터 — 9단계에서 확인)
어댑터: `lib/data/adapters/seoulSubway.ts`
