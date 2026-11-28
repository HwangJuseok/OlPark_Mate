# 올림픽공원 운영현황(입장객·주차장) (`operations`)
- 등급 **S** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/3074924/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta12/getKSCD0801`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_OPERATIONS` (없으면 KCISA_API_KEY)
- 점검(2026-11-28): **응답 형식 이상** → fixture 폴백 · 36건 · 최신 데이터 2025-12-01 · 응답에 수치 필드 없음(항목명만 제공)
- 활용: 연간·월별 방문 패턴
## 확인한 필드
근거: 실제 호출(XML)

```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatialCoverage, temporal, person, language, sourceTitle, referenceIdentifier, rights, copyrightOthers, url, contributor
```

## 응답 특이사항
- totalCount 123,808. '올림픽공원 입장객 1월' 같은 항목명만 있고 **수치 필드 없음** → 계절성은 월별주차현황 사용
어댑터: `lib/data/adapters/operations.ts`
