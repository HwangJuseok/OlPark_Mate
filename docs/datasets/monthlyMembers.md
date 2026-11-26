# 스포츠센터 월회원 이용현황 (`monthlyMembers`)
- 등급: **B** · 제공: 한국체육산업개발(주) · 유형: link · 갱신주기: 실시간 · 최종 수정일: 2026-09-21
- 출처: https://www.data.go.kr/data/15059122/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta12/getKSCD0802`
- 스펙 확인 페이지: https://www.culture.go.kr/data/openapi/openapiView.do?id=352
- 요청 인자: serviceKey(필수), numOfRows, pageNo
- 현재 상태: **fixture** (KCISA_API_KEY 입력 시 live)
- 활용: 운영자 추이
## 확인한 필드
확인 근거: 문화데이터광장 상세
```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatialCoverage, temporal, person, language, sourceTitle, referenceIdentifier, rights, copyrightOthers, url, contributor
```
어댑터: `lib/data/adapters/monthlyMembers.ts`
