# 공연정보 통합(올림픽공원 예정 공연) (`perf`)
- 등급 **S** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간
- 출처: https://www.culture.go.kr/data
- 엔드포인트: `https://api.kcisa.kr/openapi/API_CCA_144/request`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_PERF` (없으면 KCISA_API_KEY)
- 점검(2026-11-28): **응답없음** → file 폴백 · 78건 · 최신 데이터 2027-02-20 · 응답 없음(타임아웃)
- 활용: 다가오는 공연 일정(한국체육산업개발 항목만)
## 확인한 필드
근거: 실제 호출(XML, Accept: application/xml), 2026-11-27

```
TITLE, CNTC_INSTT_NM, COLLECTED_DATE, ISSUED_DATE, DESCRIPTION, IMAGE_OBJECT, LOCAL_ID, URL, VIEW_COUNT, SUB_DESCRIPTION, SPATIAL_COVERAGE, EVENT_SITE, GENRE, DURATION, NUMBER_PAGES, TABLE_OF_CONTENTS, AUTHOR, CONTACT_POINT, ACTOR, CONTRIBUTOR, AUDIENCE, CHARGE, PERIOD, EVENT_PERIOD
```

## 응답 특이사항
- totalCount 59,081 — 여러 기관 공연 통합. CNTC_INSTT_NM "한국체육산업개발(주)" 항목만 사용
- PERIOD "YYYYMMDD YYYYMMDD"(시작 끝), SPATIAL_COVERAGE 장소, DURATION 러닝타임, URL 올림픽공원 공연 상세
- 한국체육산업개발 32건 기준 DESCRIPTION·IMAGE_OBJECT·CHARGE·EVENT_PERIOD 비어 있음(포스터·시각·가격 없음)
- 등록순 정렬: 미래 공연 23건 중 22건이 1페이지, 1건이 2페이지 → 1~2페이지만 호출(약 30초), 6시간 캐시 + 저장본 먼저 표시
어댑터: `lib/data/adapters/perf.ts`
