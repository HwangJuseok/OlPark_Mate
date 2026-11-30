# 일산올림픽스포츠센터 정보 (`ilsan`)
- 등급 **B** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15059219/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta/KSCilsa`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_ILSAN` (없으면 KCISA_API_KEY)
- 점검(2026-11-30): **live** · 50건 · 최신 데이터 2026-11-23
- 활용: 주민 모드(일산)
## 확인한 필드
근거: 실제 호출(XML, 2026-11-28)

```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatialCoverage, temporal, ...
```

## 응답 특이사항
- 최근 글(2026-11)까지 있음 — 주민 모드 스포츠센터 공지에 '일산'으로 표시
어댑터: `lib/data/adapters/ilsan.ts`
