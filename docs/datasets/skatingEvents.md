# 스케이트장 이벤트 정보 (`skatingEvents`)
- 등급 **B** · 제공 한국체육산업개발(주) · 유형 file · 갱신 1회성 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15090719/fileData.do
- 실시간: odcloud `https://api.odcloud.kr/api/15090719/v1/{uddi}` (Swagger 로 최신 uddi 선택) — serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})
- 키 환경변수: `DATA_GO_KR_KEY`
- 점검(2026-11-30): **live** · 23건 · 최신 데이터 2015-01-10
- 활용: 주민 모드(겨울)
## 확인한 필드
근거: odcloud 실제 응답

```
등록일자, 마감구분, 순번, 스케이트장이벤트일련번호, 이벤트시작일자, 이벤트종료일자, 제목, 파일경로
```

## 품질 진단 (원본 23행 → 23건, odcloud 한국체육산업개발주식회사_스케이트장 이벤트 정보_20220922)
- 2012~2015년 데이터(1회성)
어댑터: `lib/data/adapters/skatingEvents.ts`
