# 올림픽공원 운영현황(입장객·주차장) (`operations`)
- 등급: **S** · 제공: 한국체육산업개발(주) · 유형: link · 갱신주기: 실시간 · 최종 수정일: 2026-09-21
- 출처: https://www.data.go.kr/data/3074924/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta12/getKSCD0801`
- 스펙 확인 페이지: https://www.culture.go.kr/data/openapi/openapiView.do?id=351
- 요청 인자: serviceKey(필수), numOfRows, pageNo
- 현재 상태: **fixture** (KCISA_API_KEY 입력 시 live)
- 활용: 연간·월별 방문 패턴
## 확인한 필드
확인 근거: 문화데이터광장 상세
```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatialCoverage, temporal, person, language, sourceTitle, referenceIdentifier, rights, copyrightOthers, url, contributor
```

## 정규화 매핑
연·월, 입장객 수, 주차(출입차량) 수 추출

## 미확인(키 승인 후 검증 필요)
입장객·주차 수치가 들어있는 필드와 형식 (설명: 연·월별 주차 수 및 입장객 수)
어댑터: `lib/data/adapters/operations.ts`
