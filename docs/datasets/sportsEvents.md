# 스포츠센터 이벤트 정보 (`sportsEvents`)
- 등급 **B** · 제공 한국체육산업개발(주) · 유형 file · 갱신 반기 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15098997/fileData.do
- 실시간: odcloud `https://api.odcloud.kr/api/15098997/v1/{uddi}` (Swagger 로 최신 uddi 선택) — serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})
- 키 환경변수: `DATA_GO_KR_KEY`
- 점검(2026-11-27): **키오류** → file 폴백 · 301건 · 최신 데이터 2026-06-17 · 키오류(401: 유효하지 않은 인증키 — 해당 데이터 활용신청 필요)
- 활용: 주민 모드(이벤트)
## 확인한 필드
근거: CSV 실제 헤더(odcloud 401)

```
일련번호, 이벤트 일련번호, 스포츠센터, 제목, 홈페이지링크, 시작일, 종료일, 첨부링크, 등록일
```

## 품질 진단 (원본 301행 → 301건, odcloud 실패(키오류(401: 유효하지 않은 인증키 — 해당 데이터 활용신청 필요)) → CSV(data/raw))
- 시작일 공란 50건
어댑터: `lib/data/adapters/sportsEvents.ts`
