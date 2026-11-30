# 분당올림픽스포츠센터 정보 (`bundang`)
- 등급 **B** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15059479/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta/KSCbuno`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_BUNDANG` (없으면 KCISA_API_KEY)
- 점검(2026-11-30): **live** · 50건 · 최신 데이터 2023-01-05
- 활용: 주민 모드(분당)
## 확인한 필드
근거: 실제 호출(XML, 2026-11-28)

```
title, creator, regDate, collectionDb, description
```

## 응답 특이사항
- 3,408건, 오래된 글부터 옴(1쪽 2014~2016년, 마지막 쪽 2019~2021년)
- regDate 는 일괄 적재일(2023-01-05 / 2024-12-03)이라 글 작성일이 아님
- 제목에 적힌 연도가 작년보다 오래돼 주민 모드 공지에서는 뺌(lib/data/freshness.ts)
어댑터: `lib/data/adapters/bundang.ts`
