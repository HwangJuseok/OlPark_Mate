# 실시간 주차현황 (`parkingLive`)
- 등급: **S** · 제공: 한국체육산업개발(주) · 유형: api · 갱신주기: 실시간 · 최종 수정일: 2026-10-13
- 출처: https://www.data.go.kr/data/15168686/openapi.do
- 엔드포인트: `https://www.ksponco.or.kr/online/main/parkingorsApi.do`
- 현재 상태: **live** (공개 키로 실시간 호출)
- 활용: 실시간 주차 안내
## 확인한 필드
확인 근거: 한국체육산업개발 pubData/64 + 실제 호출
```
요청: apiKey / 응답: parking_sum (예: [{"parking_sum":1622}])
```

## 정규화 매핑
parking_sum → ParkingLive.total (동2·남2·북2 합계)
어댑터: `lib/data/adapters/parkingLive.ts`
