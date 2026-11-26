# 올림픽공원 및 미사경정공원 유실물 정보 (`lostItems`)
- 등급: **S** · 제공: 한국체육산업개발(주) · 유형: link · 갱신주기: 실시간 · 최종 수정일: 2026-09-21
- 출처: https://www.data.go.kr/data/15038496/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta/KSClost`
- 스펙 확인 페이지: https://www.culture.go.kr/data/openapi/openapiView.do?id=420
- 요청 인자: serviceKey(필수), numOfRows, pageNo
- 현재 상태: **fixture** (KCISA_API_KEY 입력 시 live)
- 활용: 유실물 다국어 검색
## 확인한 필드
확인 근거: 문화데이터광장 상세 + data.go.kr 설명
```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatialCoverage, temporal, person, language, sourceTitle, rights, copyrightOthers, uci, contributor
```

## 정규화 매핑
title→품명, extent→수량, spatialCoverage→습득장소, regDate→접수일자 (개인정보 마스킹)

## 미확인(키 승인 후 검증 필요)
품명/수량/습득장소의 필드 매핑(설명 기준 추정) — 키 승인 후 검증
어댑터: `lib/data/adapters/lostItems.ts`
