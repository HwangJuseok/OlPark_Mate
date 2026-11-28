# 월별주차현황 (`monthlyParking`)
- 등급 **B** · 제공 한국체육산업개발(주) · 유형 file · 갱신 연간 · 최종수정일 2025-12-31
- 출처: https://www.data.go.kr/data/15131671/fileData.do
- 실시간: odcloud `https://api.odcloud.kr/api/15131671/v1/{uddi}` (Swagger 로 최신 uddi 선택) — serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})
- 키 환경변수: `DATA_GO_KR_KEY`
- 점검(2026-11-28): **live** · 72건 · 최신 데이터 2025-12-01
- 활용: 운영자 추이·붐빔 계절성
## 확인한 필드
근거: odcloud 실제 응답

```
연도, 월, 주차대수, 주차장소
```

## 응답 특이사항
- 예: `{"연도":2023,"월":"01월","주차대수":55937,"주차장소":"올림픽공원"}` (72행, 2023~2025)

## 품질 진단 (원본 72행 → 72건, odcloud 한국체육산업개발주식회사_월별주차현황_20251231)
- 월 값이 '01월' 형식 문자열
어댑터: `lib/data/adapters/monthlyParking.ts`
