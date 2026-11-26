# 올림픽공원(지샘터) 도서정보 (`library`)
- 등급: **B** · 제공: 한국체육산업개발(주) · 유형: link · 갱신주기: 실시간 · 최종 수정일: 2026-09-21
- 출처: https://www.data.go.kr/data/15008517/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta2018/getKSCD0820181`
- 스펙 확인 페이지: https://www.culture.go.kr/data/openapi/openapiView.do?id=405
- 요청 인자: serviceKey(필수), numOfRows, pageNo
- 현재 상태: **fixture** (KCISA_API_KEY 입력 시 live)
- 활용: 주민 모드(도서)
## 확인한 필드
확인 근거: 문화데이터광장 상세
```
title, alternativeTitle, creator, regDate, issuedDate, collectionDb, subject, subjectCategory, subjectKeyword, format, medium, language, sourceTitle, referenceIdentifier, localId, rights, uci, description, subDescription, url, contributor
```
어댑터: `lib/data/adapters/library.ts`
