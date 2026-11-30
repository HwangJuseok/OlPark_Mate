# 올림픽스포츠센터 강좌정보 (`sportsCourses`)
- 등급 **B** · 제공 한국체육산업개발(주) · 유형 file · 갱신 반기 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15110953/fileData.do
- 실시간: odcloud `https://api.odcloud.kr/api/15110953/v1/{uddi}` (Swagger 로 최신 uddi 선택) — serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})
- 키 환경변수: `DATA_GO_KR_KEY`
- 점검(2026-11-30): **live** · 1344건 · 최신 데이터 2026-06-01
- 활용: 주민 모드(강좌)
## 확인한 필드
근거: odcloud 실제 응답

```
강좌명, 강좌서브일련번호, 강좌일련번호, 수강금액, 수강대상, 수강시간, 수강시작일, 수강요일, 수강월, 수강종료일, 일련번호, 정원, 종목
```

## 품질 진단 (원본 2137행 → 1344건, odcloud 한국체육산업개발주식회사_올림픽스포츠센터 강좌정보_20260601)
- 수강대상 공란 다수
- 전체 2137행 중 종료일 9999-12-31(현재 운영) 1344행만 사용
어댑터: `lib/data/adapters/sportsCourses.ts`
