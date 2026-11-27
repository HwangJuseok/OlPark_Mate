# 올림픽공원 및 미사경정공원 유실물 정보 (`lostItems`)
- 등급 **S** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15038496/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta/KSClost`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_LOSTITEMS` (없으면 KCISA_API_KEY)
- 점검(2026-11-26): **응답없음** → fixture 폴백 · 60건 · 최신 데이터 2026-11-24 · 응답 없음(HTTP 504)
- 활용: 유실물 다국어 검색
## 확인한 필드
근거: 실제 호출(XML)

```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatialCoverage, temporal, person, language, sourceTitle, rights, copyrightOthers, uci, contributor
```

## 응답 특이사항
- totalCount 57,376. 개별 물품이 아닌 '습득물 공고' 게시글(본문 HTML 표에 물품 목록)
- 게이트웨이 504 간헐 발생
어댑터: `lib/data/adapters/lostItems.ts`
