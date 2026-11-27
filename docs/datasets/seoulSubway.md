# 서울 지하철 실시간 도착정보 (`seoulSubway`)
- 등급 **X** · 제공 서울특별시 · 유형 api
- 출처: https://data.seoul.go.kr/dataList/OA-12764/F/1/datasetView.do
- 엔드포인트: `http://swopenapi.seoul.go.kr/api/subway/{KEY}/json/realtimeStationArrival/0/10/{STATION}`
- 키 환경변수: `SEOUL_SUBWAY_API_KEY / SEOUL_OPEN_API_KEY`
- 점검(2026-11-26): **보조(별도 점검)** · 0건
- 활용: 귀가 플랜(지하철)
## 확인한 필드
(보조 데이터)
어댑터: `lib/data/adapters/seoulSubway.ts`
