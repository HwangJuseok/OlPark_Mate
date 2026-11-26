# 올림픽공원 장미광장 (`roseSquare`)
- 등급: **A** · 제공: 한국체육산업개발(주) · 유형: link · 갱신주기: 실시간 · 최종 수정일: 2026-09-21
- 출처: https://www.data.go.kr/data/15056986/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta/KSCrose`
- 스펙 확인 페이지: https://www.culture.go.kr/data/openapi/openapiView.do?id=126
- 요청 인자: serviceKey(필수), numOfRows, pageNo
- 현재 상태: **fixture** (KCISA_API_KEY 입력 시 live)
- 활용: 산책 코스(장미 시즌)
## 확인한 필드
확인 근거: 문화데이터광장 상세
```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatial, temporalCoverage, person, language, reference, rights, copyrightOthers, uci, contributor
```
어댑터: `lib/data/adapters/roseSquare.ts`
