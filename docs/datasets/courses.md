# 올림픽공원 교육강좌정보 (`courses`)
- 등급 **B** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15029122/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta15/getKSCD0920`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_COURSES` (없으면 KCISA_API_KEY)
- 점검(2026-11-30): **live** · 46건
- 활용: 주민 모드(교육)
## 확인한 필드
근거: 실제 호출(XML, 2026-11-28)

```
title, creator, regDate, collectionDb, description, url
```

## 응답 특이사항
- 46건 모두 2014~2015년 올림픽스케이트장 강습·이벤트 글(중복 포함). 명세의 charge·temporalCoverage 등은 비어 있음
- 진행 중 강좌로 보이지 않게 주민 모드에서 뺌(lib/data/freshness.ts)
어댑터: `lib/data/adapters/courses.ts`
