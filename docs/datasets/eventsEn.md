# 영문 공연정보 (`eventsEn`)
- 등급 **S** · 제공 한국체육산업개발(주) · 유형 file · 갱신 연간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15149169/fileData.do
- 실시간: odcloud `https://api.odcloud.kr/api/15149169/v1/{uddi}` (Swagger 로 최신 uddi 선택) — serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})
- 키 환경변수: `DATA_GO_KR_KEY`
- 점검(2026-11-28): **live** · 286건 · 최신 데이터 2026-10-17
- 활용: 외국인 챗봇·공연 일정
## 확인한 필드
근거: odcloud 실제 응답

```
공연이미지, 공연일자, 공연제목, 상세주소, 일련번호, 조회수
```

## 품질 진단 (원본 286행 → 286건, odcloud 한국체육산업개발주식회사_영문 공연정보_20260901)
- 공연장 컬럼 없음 → 제목 키워드로 추정, 추정 불가 267건
- 공연일자는 시작일 1개만 제공(종료일·시작시각 없음), 게시일로 의심되는 사례 있음
어댑터: `lib/data/adapters/eventsEn.ts`
