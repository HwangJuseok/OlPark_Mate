# 올림픽공원 공연정보 (`events`)
- 등급: **S** · 제공: 한국체육산업개발(주) · 유형: link · 갱신주기: 실시간 · 최종 수정일: 2026-09-21
- 출처: https://www.data.go.kr/data/3037877/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta/KSCperf`
- 스펙 확인 페이지: https://www.culture.go.kr/data/openapi/openapiView.do?id=96
- 요청 인자: serviceKey(필수), numOfRows, pageNo
- 현재 상태: **fixture** (KCISA_API_KEY 입력 시 live)
- 활용: 공연 일정·장소
## 확인한 필드
확인 근거: 문화데이터광장 상세
```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatial, temporalCoverage, person, language, sourceTitle, rights, copyrightOthers, uci, contributor
```

## 정규화 매핑
title→제목, spatial→공연장, temporalCoverage→기간

## 미확인(키 승인 후 검증 필요)
temporalCoverage 날짜 표기 형식
어댑터: `lib/data/adapters/events.ts`
