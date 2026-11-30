# 테니스장 예약현황 (`tennis`)
- 등급 **B** · 제공 한국체육산업개발(주) · 유형 api · 최종수정일 2025-10-22
- 출처: https://www.ksponco.or.kr/online/main/monthlyApi.do
- 엔드포인트: `https://www.ksponco.or.kr/online/main/monthlyApi.do`
- 키 환경변수: `KSPO_TENNIS_API_KEY`
- 점검(2026-11-30): **키 없음** → fixture 폴백 · 63건 · 최신 데이터 2026-12-17 · 키 없음
- 활용: 주민 모드(빈 코트)
## 확인한 필드
근거: 실제 호출

```
키 없이 `{"error":"잘못된 API 키"}`
```

## 응답 특이사항
- 요청 변수·응답 명세 미공개, 키 `KSPO_TENNIS_API_KEY` 미보유
어댑터: `lib/data/adapters/tennis.ts`
