# 올림픽공원 장미광장 (`roseSquare`)
- 등급 **A** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15056986/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta/KSCrose`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_ROSESQUARE` (없으면 KCISA_API_KEY)
- 점검(2026-11-28): **live** · 182건
- 활용: 산책 코스(장미 시즌)
## 확인한 필드
근거: 실제 호출(XML, 2026-11-28)

```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatial, temporalCoverage, person, language, reference, rights, copyrightOthers, uci, contributor
```

## 응답 특이사항
- 182건 모두 title(품종명)·creator·regDate·collectionDb 만 값이 있고 나머지 칸(설명·이미지·장소)은 비어 있음
- 품종 182개가 장미정보(roses, meta13/getKSCD0801)와 이름까지 같음
어댑터: `lib/data/adapters/roseSquare.ts`
