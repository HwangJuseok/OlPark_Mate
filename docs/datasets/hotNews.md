# 올림픽공원 핫뉴스 정보 (`hotNews`)
- 등급 **A** · 제공 한국체육산업개발(주) · 유형 file · 최종수정일 2026-06-19
- 출처: https://www.data.go.kr/data/15090715/fileData.do
- 실시간: odcloud `https://api.odcloud.kr/api/15090715/v1/{uddi}` (Swagger 로 최신 uddi 선택) — serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})
- 키 환경변수: `DATA_GO_KR_KEY`
- 점검(2026-11-26): **live** · 126건 · 최신 데이터 2026-06-19
- 활용: 홈 공지·운영 중단 안내
## 확인한 필드
근거: odcloud 실제 응답

```
등록일, 순번, 시작일, 제목, 종료일, 파일위치, 핫뉴스번호, 홈페이지 주소
```

## 품질 진단 (원본 126행 → 126건, odcloud 한국체육산업개발주식회사_올림픽공원 핫뉴스 정보_20260619)

어댑터: `lib/data/adapters/hotNews.ts`
