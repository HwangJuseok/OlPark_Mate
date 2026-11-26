# 분당올림픽스포츠센터 정보 (`bundang`)
- 등급: **B** · 제공: 한국체육산업개발(주) · 유형: link · 갱신주기: 실시간 · 최종 수정일: 2026-09-21
- 출처: https://www.data.go.kr/data/15059479/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta/KSCbuno`
- 스펙 확인 페이지: https://www.culture.go.kr/data/openapi/openapiView.do?id=117
- 요청 인자: serviceKey(필수), numOfRows, pageNo
- 현재 상태: **fixture** (KCISA_API_KEY 입력 시 live)
- 활용: 주민 모드(분당)
## 확인한 필드
확인 근거: 문화데이터광장 상세
```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatialCoverage, temporal, person, language, sourceTitle, rights, copyrightOthers, uci, contributor
```
어댑터: `lib/data/adapters/bundang.ts`
