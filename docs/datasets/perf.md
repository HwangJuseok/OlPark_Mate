# 한국문화정보원 외_공연정보(통합) (`perf`)
- 등급 **X** · 제공 한국문화정보원 외 10개 기관(한국체육산업개발 포함) · 유형 link · 갱신 상시 · 최종수정일 2026-11-27
- 출처: https://www.culture.go.kr/data
- 엔드포인트: `https://api.kcisa.kr/openapi/API_CCA_144/request`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_PERF` (없으면 KCISA_API_KEY)
- 점검(2026-11-30): **live** · 77건 · 최신 데이터 2027-02-20
- 활용: 한국체육산업개발(주) 연계분만 조회 — 다가오는 올림픽공원 공연 일정
## 확인한 필드
근거: 실제 호출(XML, Accept: application/xml), 2026-11-27 · keyword 인자 2026-12-01

```
TITLE, CNTC_INSTT_NM, COLLECTED_DATE, ISSUED_DATE, DESCRIPTION, IMAGE_OBJECT, LOCAL_ID, URL, VIEW_COUNT, SUB_DESCRIPTION, SPATIAL_COVERAGE, EVENT_SITE, GENRE, DURATION, NUMBER_PAGES, TABLE_OF_CONTENTS, AUTHOR, CONTACT_POINT, ACTOR, CONTRIBUTOR, AUDIENCE, CHARGE, PERIOD, EVENT_PERIOD
```

## 응답 특이사항
- 문화데이터광장 등록 이름 "한국문화정보원 외_공연정보(통합)" — 11개 기관 공동 제공(국립중앙극장, 한국예술종합학교, 국립부여박물관, 국립아시아문화전당, 예술의전당, (재)국립오페라단, 한국체육산업개발(주), 국립박물관문화재단, 한국문화정보원, (재)국립극단, 국립현대무용단). 갱신 상시, 데이터 수정일 2026-11-27, 상세 페이지에 이용허락 표기 없음(2026-12-01 사용자 확인) → 한국체육산업개발 데이터 수에 넣지 않음(D-083)
- 요청 인자: serviceKey, numOfRows, pageNo, keyword(검색어: 연계기관명). 명세: numOfRows·pageNo 외 조건이 있으면 빈 값이라도 &keyword= 를 넣어 호출
- keyword=한국체육산업개발(주) 1페이지 1,000행이 모두 한국체육산업개발(주) 항목("한국체육산업개발"도 같은 응답). 예전 방식(필터 없이 1~2페이지 2,000행)의 77건·다가오는 공연 21건을 모두 포함 → 1페이지만 호출(3.3MB, 예전 8.5MB)
- keyword 를 주어도 totalCount 는 전체 건수(59,124). 결과가 날짜순이 아님(1페이지 2010~2027년, 2페이지 2013~2018년), 2010~2012년 '주간행사 계획' 글 108건 포함 → 종료일 2024-12-01 이후만 사용(2024-11 까지는 올림픽공원 공연정보 KSCperf), 281건
- PERIOD "YYYYMMDD YYYYMMDD"(시작 끝), SPATIAL_COVERAGE 장소, DURATION 러닝타임, URL 올림픽공원 공연 상세
- 한국체육산업개발 32건 기준 DESCRIPTION·IMAGE_OBJECT·CHARGE·EVENT_PERIOD 비어 있음(포스터·시각·가격 없음)
- 1회 호출 2.0~24.3초(실행마다 첫 호출만 12~24초) → 6시간 캐시 + 저장본 먼저 표시(배경 갱신), 타임아웃 30초
어댑터: `lib/data/adapters/perf.ts`
