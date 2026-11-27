# 일산스포츠센터 강좌정보 (`ilsanCourses`)
- 등급 **B** · 제공 한국체육산업개발(주) · 유형 file · 갱신 연간 · 최종수정일 2026-11-24
- 출처: https://www.data.go.kr/data/15114776/fileData.do
- 실시간: odcloud `https://api.odcloud.kr/api/15114776/v1/{uddi}` (Swagger 로 최신 uddi 선택) — serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})
- 키 환경변수: `DATA_GO_KR_KEY`
- 점검(2026-11-27): **키오류** → file 폴백 · 359건 · 최신 데이터 2026-12-01 · 키오류(401: 유효하지 않은 인증키 — 해당 데이터 활용신청 필요)
- 활용: 주민 모드(일산 강좌)
## 확인한 필드
근거: CSV 실제 헤더(odcloud 401)

```
일련번호, 강좌번호, 강좌서브번호, 시작월, 강좌코드명, 강좌명, 시작종료시간, 정원, 요일, 강습반, 강좌금액, 시작종료일자, 링크주소
```

## 품질 진단 (원본 18036행 → 359건, odcloud 실패(키오류(401: 유효하지 않은 인증키 — 해당 데이터 활용신청 필요)) → CSV(data/raw))
- 시작월이 시작종료일자와 불일치하는 행 존재
- 전체 18036행 중 종료일 9999-12-31(현재 운영) 359행만 사용
어댑터: `lib/data/adapters/ilsanCourses.ts`
