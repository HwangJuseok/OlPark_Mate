# 자주 묻는 질문정보 (`faq`)
- 등급: **A** · 제공: 한국체육산업개발(주) · 유형: file · 갱신주기: 연간 · 최종 수정일: 2026-09-22
- 출처: https://www.data.go.kr/data/15089962/fileData.do
- 현재 상태: **file** (data.go.kr 파일데이터 원본 가공)
- 활용: 챗봇 지식·폴백 응답
## 확인한 필드
확인 근거: CSV 실제 헤더 + 컬럼정의(영문명 rnum, FAQ_SEQ_N, category, SBJT, TXT, MDF_D)
```
순번, 일련번호, 카테고리, 제목, 내용, 등록일
```

## 정규화 매핑
제목→question, 내용→answer

## 품질 진단 (원본 49행 → 49건)
- 카테고리 앞뒤 공백 25건
- 문장부호(마침표·물음표)가 제거된 상태로 제공
어댑터: `lib/data/adapters/faq.ts`
