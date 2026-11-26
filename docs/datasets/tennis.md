# 테니스장 예약현황 (`tennis`)
- 등급: **B** · 제공: 한국체육산업개발(주) · 유형: api · 최종 수정일: 2025-10-22
- 출처: https://www.ksponco.or.kr/online/main/monthlyApi.do
- 엔드포인트: `https://www.ksponco.or.kr/online/main/monthlyApi.do`
- 현재 상태: **fixture** (KSPO_TENNIS_API_KEY 입력 시 live)
- 활용: 주민 모드(빈 코트)
## 확인한 필드
확인 근거: 한국체육산업개발 pubData/59·60 + 실제 호출
```
엔드포인트 monthlyApi.do — 키 없이 호출 시 {"error":"잘못된 API 키"}
```

## 미확인(키 승인 후 검증 필요)
요청 변수명·응답 필드 (공개 키·명세 미게시)
어댑터: `lib/data/adapters/tennis.ts`
