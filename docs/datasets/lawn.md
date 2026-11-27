# 잔디시설정보 (`lawn`)
- 등급 **A** · 제공 한국체육산업개발(주) · 유형 file · 갱신 연간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15143220/fileData.do
- 실시간: odcloud `https://api.odcloud.kr/api/15143220/v1/{uddi}` (Swagger 로 최신 uddi 선택) — serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})
- 키 환경변수: `DATA_GO_KR_KEY`
- 점검(2026-11-27): **키오류** → file 폴백 · 7건 · 키오류(401: 유효하지 않은 인증키 — 해당 데이터 활용신청 필요)
- 활용: 피크닉·산책 코스(개방 기간)
## 확인한 필드
근거: CSV 실제 헤더(odcloud 401)

```
순서, 장소, 개방시간, 개방내용, 링크
```

## 품질 진단 (원본 8행 → 7건, odcloud 실패(키오류(401: 유효하지 않은 인증키 — 해당 데이터 활용신청 필요)) → CSV(data/raw))
- 장소 중복: 나홀로나무
- '개방시간' 컬럼에 시간 대신 '개방시간' 문자열이 들어 있음
어댑터: `lib/data/adapters/lawn.ts`
