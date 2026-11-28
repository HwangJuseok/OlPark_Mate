# 출차 모델 결과 (실데이터 기반)

- 생성: 2026-11-28T18:18:41.391Z
- 입력: data/raw/inout2025.csv (입차일시·출차일시) · 행사: 실데이터 저녁 출차 급증으로 감지(95일, 공연명 매칭 93일) + 영문 공연정보·연계 데이터 + KOPIS 공연 이력 127건(감지한 날 중 93일 일치 — 공연장 좌석 수·시작 시각)
- 레코드 2,259,594건 · 출차일시 누락(장기주차) 제외 0건 · 원본이 잘린 날 제외 131일 · 행사일 95일
- 추정 출구 처리용량: 27.3대/분 (행사일 저녁 10분 최대 출차량의 75분위 기준)
- 추정 동시 주차 최대(98분위): 3,279대
- 홀드아웃(2025-09-13~2025-12-07, 행사 18건): 10분당 출차 MAE **50.9대** (기준모델 평균곡선 51.7대), 90% 출차 완료시각 MAE 17분
- 예측 방법 비교(홀드아웃 MAE): 평균 곡선(기준) 51.7대 · 이전(KOPIS 없이 규모) 51.6대 · KOPIS 좌석 수로 규모 50.9대 · 좌석 수 비례 59.1대 → 채택: **kopisScale** (학습 기간 안 검증으로 고름: kopisScale 48.3 · seatScaled 61.1)
- 검증 확장(기준 모델 3개 · 행사 단위 부트스트랩 4,000회 · Holm 보정 · 2024-07 외부 검증): [exit-curve-validation.md](exit-curve-validation.md) — `scripts/validate-exit-model.ts` (종합: [model-validation.md](model-validation.md))

| 그룹 | n | 0분 대기 p50/p90 | 30분 뒤 | 60분 뒤 |
|---|---|---|---|---|
| small|weekday|clear | 4 | 0/0분 | 3/7분 | 2/4분 |
| small|weekday|rain | 3 | 0/0분 | 3/4분 | 2/2분 |
| small|weekend|clear | 3 | 0/0분 | 19/28분 | 13/24분 |
| small|weekend|rain (←small|*|rain) | 3 | 0/0분 | 2/3분 | 1/1분 |
| medium|weekday|clear | 6 | 0/0분 | 7/23분 | 1/7분 |
| medium|weekday|rain (←medium|weekday|*) | 6 | 0/0분 | 7/23분 | 1/7분 |
| medium|weekend|clear | 8 | 0/0분 | 15/25분 | 8/18분 |
| medium|weekend|rain (←medium|weekend|*) | 9 | 0/0분 | 15/24분 | 7/18분 |
| large|weekday|clear | 8 | 0/0분 | 33/46분 | 14/43분 |
| large|weekday|rain | 5 | 0/0분 | 32/57분 | 10/26분 |
| large|weekend|clear | 42 | 0/0분 | 24/36분 | 16/27분 |
| large|weekend|rain | 15 | 0/0분 | 18/40분 | 6/22분 |
