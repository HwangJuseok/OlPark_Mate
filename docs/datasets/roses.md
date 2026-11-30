# 올림픽공원 장미정보(수목정보) (`roses`)
- 등급 **A** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15024888/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta13/getKSCD0801`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_ROSES` (없으면 KCISA_API_KEY)
- 점검(2026-11-30): **live** · 182건
- 활용: 산책 코스·장미 품종 안내
## 확인한 필드
근거: 실제 호출(XML, KCISA_KEY_ROSES)

```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, subDescription, spatial, temporalCoverage, person, language, reference, referenceIdentifier, rights, copyrightOthers, url, contributor
```

## 응답 특이사항
- data.go.kr 명칭은 '수목정보'지만 응답은 장미 품종(collectionDb '올림픽공원 장미정보', 182건)
- 같은 키로 장미광장(KSCrose) 호출 시 401
어댑터: `lib/data/adapters/roses.ts`
