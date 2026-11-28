# 스포츠센터 월회원 이용현황 (`monthlyMembers`)
- 등급 **B** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15059122/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta12/getKSCD0802`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_MONTHLYMEMBERS` (없으면 KCISA_API_KEY)
- 점검(2026-11-28): **응답 형식 이상** → fixture 폴백 · 144건 · 최신 데이터 2015-12-01 · empty response
- 활용: 운영자 추이
## 확인한 필드
근거: 실제 호출(XML, 2026-11-28)

```
title, creator, regDate, collectionDb, description, url
```

## 응답 특이사항
- 31,968건 모두 2015 백서 목차(예: 올림픽수영장 월회원 1월 + 백서 쪽 링크)이고 회원 수 숫자가 없음 → 샘플(fixture) 유지
어댑터: `lib/data/adapters/monthlyMembers.ts`
