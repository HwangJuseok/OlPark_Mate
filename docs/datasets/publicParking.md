# 서울시 공영주차장 안내·실시간 주차대수 + 송파구 주차장정보(공원 근처) (`publicParking`)
- 등급 **X** · 제공 서울특별시 · 유형 api · 갱신 실시간 · 최종수정일 2026-11-28
- 출처: https://data.seoul.go.kr/dataList/OA-13122/S/1/datasetView.do
- 엔드포인트: `http://openapi.seoul.go.kr:8088/{KEY}/json/GetParkInfo · GetParkingInfo (OA-21709)`
- 키 환경변수: `SEOUL_OPEN_API_KEY`
- 점검(2026-11-28): **live** · 16건
- 활용: 주차 혼잡 시 근처 공영주차장 추천
## 확인한 필드
(보조 데이터)
어댑터: `lib/data/adapters/publicParking.ts`
