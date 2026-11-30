# 기상청 단기예보 조회서비스(동네예보) (`kmaForecast`)
- 등급 **X** · 제공 기상청 · 유형 api
- 출처: https://www.data.go.kr/data/15084084/openapi.do
- 엔드포인트: `https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst`
- 키 환경변수: `KMA_KEY / DATA_GO_KR_KEY`
- 점검(2026-11-30): **live** · 5건 · 최신 데이터 2026-12-04
- 활용: 날씨·야외공연 우천 경고
## 확인한 필드
(보조 데이터)
어댑터: `lib/data/adapters/kmaForecast.ts`
