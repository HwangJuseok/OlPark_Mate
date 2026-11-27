# 올림픽공원 대관정보 (`rentals`)
- 등급 **S** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-11-23
- 출처: https://www.data.go.kr/data/15015212/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta12/getKSCD0803`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_RENTALS` (없으면 KCISA_API_KEY)
- 점검(2026-11-26): **live** · 717건
- 활용: 붐빔 캘린더·운영자 예보
## 확인한 필드
근거: 실제 호출(XML)

```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatial, temporalCoverage, person, language, sourceTitle, referenceIdentifier, rights, copyrightOthers, url, contributor
```

## 응답 특이사항
- totalCount 717. 값이 있는 필드는 title·spatial·url 뿐, **날짜 필드 전부 비어 있음** → 캘린더 미사용
어댑터: `lib/data/adapters/rentals.ts`
