# 스포츠센터 종목정보 (`sportsItems`)
- 등급 **B** · 제공 한국체육산업개발(주) · 유형 file · 최종수정일 2025-08-22
- 출처: https://www.data.go.kr/data/15144839/fileData.do
- 실시간: odcloud `https://api.odcloud.kr/api/15144839/v1/{uddi}` (Swagger 로 최신 uddi 선택) — serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})
- 키 환경변수: `DATA_GO_KR_KEY`
- 점검(2026-11-27): **live** · 375건 · 최신 데이터 2025-06-16
- 활용: 주민 모드 종목 목록
## 확인한 필드
근거: odcloud 실제 응답

```
종목코드, 종목명, 시작 종료일, 등록일
```

## 응답 특이사항
- 375건 중 374건 운영 중(종료 9999-12-31)
- '시작 종료일' 한 칸에 '시작~종료' 문자열

## 품질 진단 (원본 375행 → 375건, odcloud 한국체육산업개발주식회사_스포츠센터 종목정보_20250822)
- '시작 종료일'이 '시작~종료' 한 칸에 들어 있음(종료 9999-12-31 = 운영 중)
어댑터: `lib/data/adapters/sportsItems.ts`
