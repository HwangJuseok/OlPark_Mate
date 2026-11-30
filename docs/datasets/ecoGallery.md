# 올림픽공원 생태공원 갤러리 (`ecoGallery`)
- 등급 **A** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15056581/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta/KSCseng`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_ECOGALLERY` (없으면 KCISA_API_KEY)
- 점검(2026-11-30): **live** · 268건
- 활용: 산책 코스 사진
## 확인한 필드
근거: 실제 호출(XML)

```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatial, temporalCoverage, person, language, reference, rights, copyrightOthers, uci, contributor
```

## 응답 특이사항
- totalCount 268, 사진 제목만 있고 이미지 URL 없음 → 사진은 비정형데이터(ecoPhotos) 사용
어댑터: `lib/data/adapters/ecoGallery.ts`
