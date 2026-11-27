# 공지사항 (`notices`)
- 등급 **A** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15100882/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta/KSCnoti`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_NOTICES` (없으면 KCISA_API_KEY)
- 점검(2026-11-27): **live** · 50건 · 최신 데이터 2021-02-24
- 활용: 챗봇 공지 안내
## 확인한 필드
근거: 실제 호출(XML)

```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatialCoverage, temporal, person, language, sourceTitle, rights, copyrightOthers, uci, contributor
```

## 응답 특이사항
- description 에 HTML, 큰따옴표가 `<DQ>` 로 치환된 사례
어댑터: `lib/data/adapters/notices.ts`
