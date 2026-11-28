# 데이터 범위 점검 (작업 0)

모든 수치는 `npx tsx scripts/data-coverage.ts` 출력이다(2026-11-28T20:53:27.842Z). 날짜 목록은 `data/processed/event-days.json`에 고정했고, 이후 분석은 이 목록을 쓴다.

## 1. 고정한 날짜 목록

- 행사일(출차 표본) **95일**: 학습 77일, 홀드아웃(2025-09-13~) **18일**.
- 10분 원본에서 잘린 날 **131일**: 하루 입차가 중앙값의 40% 미만인 날이다.

## 2. 연계 데이터(API_CPM_009, 1시간 단위)가 잘린 날을 메우는가

- 연계 데이터 범위: 2025-01-01~2025-12-31, 358일 7803시간. 24시간이 모두 있는 날은 304일이다.
- 잘린 131일 가운데 연계 값이 24시간 모두 있는 날은 **66일**, 하나도 없는 날은 14일이다.

| 월 | 잘린 날 | 그중 연계 24시간 있음 |
|---|---|---|
| 2025-01 | 6 | 6 |
| 2025-02 | 1 | 1 |
| 2025-03 | 1 | 1 |
| 2025-04 | 1 | 0 |
| 2025-05 | 1 | 0 |
| 2025-06 | 1 | 0 |
| 2025-07 | 1 | 0 |
| 2025-08 | 31 | 28 |
| 2025-09 | 30 | 26 |
| 2025-10 | 3 | 3 |
| 2025-11 | 21 | 1 |
| 2025-12 | 20 | 0 |
| 2026-01 | 12 | 0 |
| 2026-02 | 2 | 0 |

## 3. 두 원천의 정의 대조

대조에는 둘 다 완전한 날(2025-01~07, 10월)의 5465시간을 썼다. 연계 '주차대수'를 아래 후보와 비교했다.

| 원본 쪽 후보 | 상관 r | 중앙 비율(연계/원본) | 완전 일치 비율 |
|---|---|---|---|
| 원본 전체 입구 재차(정시) | 0.944 | 0.997 | 0.018 |
| 원본 전체 입구 재차(그 시간 끝) | 1 | 1 | 0.867 |
| 원본 세 구역 재차(정시) | 0.909 | 1.642 | 0 |
| 원본 그 시간 입차 수 | 0.801 | 4.022 | 0 |

- 가장 비슷한 정의는 **원본 전체 입구 재차(그 시간 끝)**이다(r 1).
- 연계 값의 86.7%가 그 정의와 **정확히 같다**. 연계 데이터는 같은 입출차 원본에서 '그 시간이 끝날 때 공원 전체 재차'로 계산한 값으로 보인다. 그래서 10분 원본이 잘린 날도 연계 값이 있으면 **시간 단위 만차 판정**에 쓸 수 있다(만차 기준 용량 추정치도 같은 전체 입구 재차 기준이다).
- 세 구역(동2·남2·북2) 재차는 전체 입구 재차의 일부다(중앙 비율 1.642). 실시간 API(세 구역)와 연계·만차 기준(전체)은 범위가 다르다.

## 4. 2025 다일 공연(같은 공연명, 연속 날짜) 18묶음

표본의 공연명은 그날 공연 목록을 이은 문자열이다. 그래서 "같은 공연명"은 그날 공연 목록 전체가 같다는 뜻이다. 한 묶음 안에서 학습과 홀드아웃이 섞인 경우는 없다(구분 열).

| 공연 | 날짜 | 구분 |
|---|---|---|
| 나훈아 2024 고마웠습니다-라스트 콘서트(LAST CONCERT) | 2025-01-10, 2025-01-11 | train/train |
| 2025 SUHO CONCERT 〈SU:HOMME〉 ENCORE / 터치드(TOUCHED) 단독 콘서트 HIGHLIGHT Ⅲ / 2025 BABYMONSTER 1st WORLD TOUR 〈HELLO MONSTERS〉 IN SEOUL | 2025-01-25, 2025-01-26 | train/train |
| 2025 황영웅 앨범 발매 쇼케이스 PANORAMA : SHOWKING / 2025 LEECHANGSUB SOLO CONCERT 〈The Wayfarer〉 ENCORE / 2025 검정치마 단독공연 SONGS TO BRING YOU HOME | 2025-02-08, 2025-02-09 | train/train |
| 2025 박지현 콘서트 쇼맨쉽 SHOWMANSHIP / 2025 TWS 1ST FANMEETING 〈42:CLUB〉 IN SEOUL / 2025 윤하 앵콜 콘서트 〈GROWTH THEORY : Final Edition〉 | 2025-02-15, 2025-02-16 | train/train |
| 2025 영탁 단독 콘서트 TAK SHOW3 - 앙코르 / 2025 ONEW CONCERT [ONEW THE LIVE : CONNECTION] IN SEOUL | 2025-02-22, 2025-02-23 | train/train |
| TAEYEON CONCERT - The TENSE | 2025-03-07, 2025-03-08, 2025-03-09 | train/train/train |
| EUNHYUK LIVE TOUR 2025 -Limitless: Time- Special in SEOUL, 2025 IVE THE 3RD FAN CONCERT 〈IVE SCOUT〉 | 2025-04-05, 2025-04-06 | train/train |
| 2025 STAYC TOUR STAY TUNED, 2025 2NE1 CONCERT ［WELCOME BACK］ ENCORE IN SEOUL | 2025-04-12, 2025-04-13 | train/train |
| 2025 OH MY GIRL CONCERT [Milky Way], 2025 ZEROBASEONE FAN-CON［BLUE MANSION］ | 2025-04-19, 2025-04-20 | train/train |
| 2024-25 TAEMIN WORLD TOUR [Ephemeral Gaze] Finale / 2024-25 TAEMIN WORLD TOUR [Ephemeral Gaze] Finale, DAESUNG 2025 ASIA TOUR：D’s WAVE IN SEOUL / DAESUNG 2025 ASIA TOUR：D’s WAVE IN SEOUL | 2025-04-26, 2025-04-27 | train/train |
| YUURI ARENA LIVE 2025 at SEOUL, Xdinary Heroes〈Beautiful Mind〉World Tour in SEOUL | 2025-05-03, 2025-05-04 | train/train |
| 뷰티풀 민트 라이프 2025 / 뷰티풀 민트 라이프 2025, 2025 IRENE & SEULGI Concert Tour [ BALANCE ] in SEOUL | 2025-06-14, 2025-06-15 | train/train |
| 2025 RIIZE CONCERT TOUR [RIIZING LOUD] IN SEOUL | 2025-07-04, 2025-07-05, 2025-07-06 | train/train/train |
| HIGHLIGHT LIVE 2025 [RIDE OR DIE] | 2025-07-12, 2025-07-13 | train/train |
| 2025 MONSTA X CONNECT X | 2025-07-18, 2025-07-19, 2025-07-20 | train/train/train |
| BOYNEXTDOOR TOUR [KNOCK ON Vol.1] FINAL, 2025 WINNER CONCERT ［IN OUR CIRCLE］ | 2025-07-26, 2025-07-27 | train/train |
| 2025 쎄시봉 ［The Last］ 콘서트 - 서울 / 2025-26 TREASURE TOUR［PULSE ON］IN SEOUL / 2025 하현상 콘서트 〈Navy Horizon〉 | 2025-10-11, 2025-10-12 | holdout/holdout |
| 그랜드 민트 페스티벌 2025 / 비보쇼 with Friends | 2025-10-18, 2025-10-19 | holdout/holdout |
