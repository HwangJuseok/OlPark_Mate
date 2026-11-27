# 자주 묻는 질문정보 (`faq`)
- 등급 **A** · 제공 한국체육산업개발(주) · 유형 file · 갱신 연간 · 최종수정일 2026-09-22
- 출처: https://www.data.go.kr/data/15089962/fileData.do
- 실시간: odcloud `https://api.odcloud.kr/api/15089962/v1/{uddi}` (Swagger 로 최신 uddi 선택) — serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})
- 키 환경변수: `DATA_GO_KR_KEY`
- 점검(2026-11-26): **live** · 49건 · 최신 데이터 2026-08-19
- 활용: 챗봇 지식·폴백 응답
## 확인한 필드
근거: odcloud 실제 응답

```
내용, 등록일, 순번, 일련번호, 제목, 카테고리
```

## 품질 진단 (원본 49행 → 49건, odcloud 한국체육산업개발주식회사_자주 묻는 질문정보_20260819)
- 문장부호(마침표·물음표)가 제거된 상태로 제공
어댑터: `lib/data/adapters/faq.ts`
