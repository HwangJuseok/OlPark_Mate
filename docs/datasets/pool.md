# 올림픽수영장 정보 (`pool`)
- 등급 **B** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15059528/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta/KSCswno`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_POOL` (없으면 KCISA_API_KEY)
- 점검(2026-11-27): **live** · 50건 · 최신 데이터 2026-11-27
- 활용: 주민 모드
## 확인한 필드
근거: 실제 호출(XML)

```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatialCoverage, temporal, person, language, sourceTitle, rights, copyrightOthers, uci, contributor
```
어댑터: `lib/data/adapters/pool.ts`
