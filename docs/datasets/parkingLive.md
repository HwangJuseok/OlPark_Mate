# 실시간 주차현황 (`parkingLive`)
- 등급 **S** · 제공 한국체육산업개발(주) · 유형 api · 갱신 실시간 · 최종수정일 2026-10-13
- 출처: https://www.data.go.kr/data/15168686/openapi.do
- 엔드포인트: `https://www.ksponco.or.kr/online/main/parkingorsApi.do`
- 키 환경변수: `KSPONCO_PARKING_API_KEY`
- 점검(2026-11-27): **live** · 1건
- 활용: 실시간 주차 안내
## 확인한 필드
근거: 실제 호출

```
요청 apiKey(KSPONCO_PARKING_API_KEY) / 응답 `[{"parking_sum":1782}]`
```

## 응답 특이사항
- 파라미터는 `apiKey` 만 동작(`ApiKey`·`apikey` → 401 `{"error":"잘못된 API 키"}`)
- Content-Type 은 text/html 이지만 본문은 JSON
- 문서상 결과코드 0000/9999 는 정상 응답에 없음 → 9999·'점검' 문자열 감지 시 점검중 처리
- 동2·남2·북2 합계 1개 값만 제공(주차장별·주차면 수 없음)
- 혼잡률(%)은 2025 동시주차 최대(추정) 대비 — data/processed/parking-calibration.json
어댑터: `lib/data/adapters/parkingLive.ts`
