# 분당올림픽스포츠센터 정보 (`bundang`)
- 등급 **B** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15059479/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta/KSCbuno`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_BUNDANG` (없으면 KCISA_API_KEY)
- 점검(2026-11-28): **키 없음** → fixture 폴백 · 5건 · 최신 데이터 2026-11-25 · 키 없음
- 활용: 주민 모드(분당)
## 확인한 필드
근거: 문화데이터광장 명세

```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatialCoverage, temporal, ...
```
어댑터: `lib/data/adapters/bundang.ts`
