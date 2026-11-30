# 올림픽공원 공연정보 (`events`)
- 등급 **S** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/3037877/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/service/rest/meta/KSCperf`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_EVENTS` (없으면 KCISA_API_KEY)
- 점검(2026-11-30): **live** · 164건 · 최신 데이터 2024-11-01
- 활용: 공연 일정·장소
## 확인한 필드
근거: 실제 호출(XML)

```
title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description, spatial, temporalCoverage, person, language, sourceTitle, rights, copyrightOthers, uci, contributor
```

## 응답 특이사항
- totalCount 2,502, 대부분 2010~2015년 공연 기록
- 날짜 전용 필드 없음: temporalCoverage(시작 시각 또는 날짜 문구)·본문에서 추출
- extent=러닝타임("60분", "4시간 30분"), spatial=장소, regDate=적재 시각(2025-01-02 일괄)
어댑터: `lib/data/adapters/events.ts`
