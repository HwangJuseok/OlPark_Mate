# 주차장 혼잡도 정보 (`parkingCongestion`)
- 등급 **S** · 제공 한국체육산업개발(주) · 유형 file · 갱신 월간 · 최종수정일 2026-09-22
- 출처: https://www.data.go.kr/data/15164156/fileData.do
- 실시간: odcloud `https://api.odcloud.kr/api/15164156/v1/{uddi}` (Swagger 로 최신 uddi 선택) — serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})
- 키 환경변수: `DATA_GO_KR_KEY`
- 점검(2026-11-27): **키오류** → file 폴백 · 699건 · 최신 데이터 2026-08-12 · 키오류(401: 유효하지 않은 인증키 — 해당 데이터 활용신청 필요)
- 활용: 주차장별 원활/혼잡/만차 패턴
## 확인한 필드
근거: CSV 실제 헤더(odcloud 401)

```
일련번호, 주차장아이디, 주차구역, 혼잡도(원활/혼잡/만차), 등록일, 등록시간
```

## 품질 진단 (원본 699행 → 699건, odcloud 실패(키오류(401: 유효하지 않은 인증키 — 해당 데이터 활용신청 필요)) → CSV(data/raw))
- 등록시간 분:초가 등록일 월:일과 동일한 레코드 699/699건 → 시(hour)만 사용
- 동일 주차구역에 주차장아이디가 여러 개: P7(13,8), P5(6,5)
어댑터: `lib/data/adapters/parkingCongestion.ts`
