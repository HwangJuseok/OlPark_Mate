# DATA_STATUS — 활용 데이터 현황

> 자동 생성: `npx tsx --conditions=react-server --env-file=.env scripts/check-apis.ts && npx tsx scripts/gen-docs.ts`
> 점검 시각: 2026-11-30T04:16:09.884Z · 실제 호출 결과(키 값은 기록하지 않음). 실행 중 상태는 앱 **/developers**, **/admin → 데이터 품질 리포트**.

**한국체육산업개발 데이터 41종** — live 31 · file 3 · 키 없음 1 · 키오류 0 · 응답없음 0 · 기타 6

상태 정의
- **live**: 실시간 API 정상 응답
- **file**: data.go.kr 파일 원본·수집 스크립트로 만든 `data/processed/<key>.json` (연계 데이터는 5초당 1회 제한으로 스크립트 수집)
- **키 없음**: 환경변수 미설정 → fixture(샘플, 화면에 '샘플' 배지)로 폴백
- **키오류**: 키 거부(401). data.go.kr 의 경우 해당 데이터 활용신청이 안 된 상태 → file 폴백
- **응답없음**: 타임아웃·5xx(504 간헐) → 캐시 → file/fixture 폴백
- **응답 형식 이상**: 응답은 오나 쓸 수 있는 값이 없음(예: 운영현황 수치 없음)
- **오래됨**: 상세페이지 최종수정일이 갱신주기를 넘김 (실시간 90일·월간 45일·반기 200일·연간 400일)

| 등급 | key | 데이터 | 키 환경변수 | 상태 | 폴백 | 건수 | 최신 데이터 | 최종수정일 | 스펙 |
|---|---|---|---|---|---|---|---|---|---|
| S | `linked` | 올림픽공원 차량입출차·공연·날씨 연계 데이터 | `KCISA_KEY_LINKED` | **file** | file | 7803 | 2025-07-28 | 2026-09-21 | [스펙](docs/datasets/linked.md) |
| S | `inout` | 올림픽공원 입출차 정보(2024-07, 215,528건) | `DATA_GO_KR_KEY` | **file** | file | 31 | 2024-07-31 | 2024-07-31 | [스펙](docs/datasets/inout.md) |
| S | `inout2025` | 올림픽공원 입출차정보(전체구역, 2025, 수집 원본 2,411,225건 / 학습 2,259,594건) | `KCISA_KEY_INOUT2025` | **live** | — | 1 |  | ⚠ 오래됨(최종수정 2026-08-11) | [스펙](docs/datasets/inout2025.md) |
| S | `parkingLive` | 실시간 주차현황 | `KSPONCO_PARKING_API_KEY` | **live** | — | 1 |  | 2026-10-13 | [스펙](docs/datasets/parkingLive.md) |
| S | `parkingCongestion` | 주차장 혼잡도 정보 | `DATA_GO_KR_KEY` | **live** | — | 699 | 2026-08-12 | ⚠ 오래됨(최종수정 2026-09-22) | [스펙](docs/datasets/parkingCongestion.md) |
| S | `eventsEn` | 영문 공연정보 | `DATA_GO_KR_KEY` | **live** | — | 286 | 2026-10-17 | 2026-09-21 | [스펙](docs/datasets/eventsEn.md) |
| S | `events` | 올림픽공원 공연정보 | `KCISA_KEY_EVENTS` | **live** | — | 164 | 2024-11-01 | 2026-09-21 | [스펙](docs/datasets/events.md) |
| S | `perf` | 공연정보 통합(올림픽공원 예정 공연) | `KCISA_KEY_PERF` | **live** | — | 77 | 2027-02-20 |  | [스펙](docs/datasets/perf.md) |
| X | `kopis` | 공연예술통합전산망(KOPIS) 공연정보 — 올림픽공원 | `KOPIS_API_KEY` | **live** | — | 26 | 2027-03-23 |  | [스펙](docs/datasets/kopis.md) |
| S | `rentals` | 올림픽공원 대관정보 | `KCISA_KEY_RENTALS` | **live** | — | 717 |  | 2026-11-23 | [스펙](docs/datasets/rentals.md) |
| S | `operations` | 올림픽공원 운영현황(입장객·주차장) | `KCISA_KEY_OPERATIONS` | **응답 형식 이상** | fixture | 36 | 2025-12-01 | 2026-09-21 | [스펙](docs/datasets/operations.md) |
| S | `lostItems` | 올림픽공원 및 미사경정공원 유실물 정보 | `KCISA_KEY_LOSTITEMS` | **live** | — | 294 | 2026-11-18 | 2026-09-21 | [스펙](docs/datasets/lostItems.md) |
| A | `faq` | 자주 묻는 질문정보 | `DATA_GO_KR_KEY` | **live** | — | 49 | 2026-08-19 | 2026-09-22 | [스펙](docs/datasets/faq.md) |
| A | `notices` | 공지사항 | `KCISA_KEY_NOTICES` | **live** | — | 50 | 2021-02-24 | 2026-09-21 | [스펙](docs/datasets/notices.md) |
| A | `news` | 올팍소식 | `KCISA_KEY_NEWS` | **live** | — | 50 | 2024-12-17 | 2026-09-21 | [스펙](docs/datasets/news.md) |
| A | `posters` | 공연 포스터 정보 | `KCISA_KEY_POSTERS` | **어댑터 없음** |  | 0 |  | 2024-04-04 | [스펙](docs/datasets/posters.md) |
| A | `roses` | 올림픽공원 장미정보(수목정보) | `KCISA_KEY_ROSES` | **live** | — | 182 |  | 2026-09-21 | [스펙](docs/datasets/roses.md) |
| A | `roseSquare` | 올림픽공원 장미광장 | `KCISA_KEY_ROSESQUARE` | **live** | — | 182 |  | 2026-09-21 | [스펙](docs/datasets/roseSquare.md) |
| A | `ecoGallery` | 올림픽공원 생태공원 갤러리 | `KCISA_KEY_ECOGALLERY` | **live** | — | 268 |  | 2026-09-21 | [스펙](docs/datasets/ecoGallery.md) |
| A | `photoGallery` | 포토 갤러리 | `KCISA_KEY_PHOTOGALLERY` | **live** | — | 50 | 2026-11-30 | 2026-09-21 | [스펙](docs/datasets/photoGallery.md) |
| A | `lawn` | 잔디시설정보 | `DATA_GO_KR_KEY` | **live** | — | 7 |  | 2026-09-21 | [스펙](docs/datasets/lawn.md) |
| A | `hotNews` | 올림픽공원 핫뉴스 정보 | `DATA_GO_KR_KEY` | **live** | — | 126 | 2026-06-19 | 2026-06-19 | [스펙](docs/datasets/hotNews.md) |
| A | `ecoPhotos` | 올림픽공원 생태공원 갤러리(비정형데이터) | `—` | **file** | file | 233 | 2012-09-11 | 2026-07-13 | [스펙](docs/datasets/ecoPhotos.md) |
| A | `realistic` | 올림픽공원 공연장 실감형 콘텐츠 | `DATA_GO_KR_KEY` | **live** | — | 14 |  | 2026-09-22 | [스펙](docs/datasets/realistic.md) |
| B | `skating` | 올림픽공원 스케이트장 정보 | `KCISA_KEY_SKATING` | **live** | — | 11 | 2026-11-30 | 2026-09-21 | [스펙](docs/datasets/skating.md) |
| B | `skatingEvents` | 스케이트장 이벤트 정보 | `DATA_GO_KR_KEY` | **live** | — | 23 | 2015-01-10 | 2026-09-21 | [스펙](docs/datasets/skatingEvents.md) |
| B | `tennis` | 테니스장 예약현황 | `KSPO_TENNIS_API_KEY` | **키 없음** | fixture | 63 | 2026-12-17 | 2025-10-22 | [스펙](docs/datasets/tennis.md) |
| B | `pool` | 올림픽수영장 정보 | `KCISA_KEY_POOL` | **live** | — | 50 | 2026-11-30 | 2026-09-21 | [스펙](docs/datasets/pool.md) |
| B | `poolCourses` | 올림픽수영장 강좌정보 | `DATA_GO_KR_KEY` | **응답 형식 이상** | file | 281 | 2026-12-01 | 2026-11-24 | [스펙](docs/datasets/poolCourses.md) |
| B | `sportsCenter` | 올림픽공원 스포츠센터 정보 | `KCISA_KEY_SPORTSCENTER` | **live** | — | 50 | 2026-11-30 | 2026-09-21 | [스펙](docs/datasets/sportsCenter.md) |
| B | `sportsCourses` | 올림픽스포츠센터 강좌정보 | `DATA_GO_KR_KEY` | **live** | — | 1344 | 2026-06-01 | 2026-09-21 | [스펙](docs/datasets/sportsCourses.md) |
| B | `bundang` | 분당올림픽스포츠센터 정보 | `KCISA_KEY_BUNDANG` | **live** | — | 50 | 2023-01-05 | 2026-09-21 | [스펙](docs/datasets/bundang.md) |
| B | `bundangCourses` | 분당스포츠센터 강좌정보 | `DATA_GO_KR_KEY` | **응답 형식 이상** | file | 313 | 2026-12-01 | 2026-11-25 | [스펙](docs/datasets/bundangCourses.md) |
| B | `ilsan` | 일산올림픽스포츠센터 정보 | `KCISA_KEY_ILSAN` | **live** | — | 50 | 2026-11-23 | 2026-09-21 | [스펙](docs/datasets/ilsan.md) |
| B | `ilsanCourses` | 일산스포츠센터 강좌정보 | `DATA_GO_KR_KEY` | **응답 형식 이상** | file | 359 | 2026-12-01 | 2026-11-24 | [스펙](docs/datasets/ilsanCourses.md) |
| B | `sportsEvents` | 스포츠센터 이벤트 정보 | `DATA_GO_KR_KEY` | **live** | — | 301 | 2026-06-17 | 2026-09-21 | [스펙](docs/datasets/sportsEvents.md) |
| B | `soccer` | 올팍축구장 정보 | `KCISA_KEY_SOCCER` | **live** | — | 50 | 2026-11-30 | 2026-09-21 | [스펙](docs/datasets/soccer.md) |
| B | `courses` | 올림픽공원 교육강좌정보 | `KCISA_KEY_COURSES` | **live** | — | 46 |  | 2026-09-21 | [스펙](docs/datasets/courses.md) |
| B | `library` | 올림픽공원 도서정보(지샘터) | `KCISA_KEY_LIBRARY` | **live** | — | 100 |  | 2026-09-21 | [스펙](docs/datasets/library.md) |
| B | `monthlyParking` | 월별주차현황 | `DATA_GO_KR_KEY` | **live** | — | 72 | 2025-12-01 | 2025-12-31 | [스펙](docs/datasets/monthlyParking.md) |
| B | `sportsItems` | 스포츠센터 종목정보 | `DATA_GO_KR_KEY` | **live** | — | 375 | 2025-06-16 | 2025-08-22 | [스펙](docs/datasets/sportsItems.md) |
| B | `monthlyMembers` | 스포츠센터 월회원 이용현황 | `KCISA_KEY_MONTHLYMEMBERS` | **응답 형식 이상** | fixture | 144 | 2015-12-01 | 2026-09-21 | [스펙](docs/datasets/monthlyMembers.md) |
| X | `kmaForecast` | 기상청 단기예보 조회서비스(동네예보) | `KMA_KEY / DATA_GO_KR_KEY` | **live** | — | 5 | 2026-12-04 |  | [스펙](docs/datasets/kmaForecast.md) |
| X | `facilities` | 올림픽공원 편의시설 정보(화장실·음수대 등 좌표) | `DATA_GO_KR_KEY` | **live** | — | 161 |  | 2021-09-24 | [스펙](docs/datasets/facilities.md) |
| X | `nearbyFacilities` | 전국체육시설 정보(송파구 — 공원 근처 체육시설) | `DATA_GO_KR_KEY` | **live** | — | 908 |  | 2026-11-28 | [스펙](docs/datasets/nearbyFacilities.md) |
| X | `openMeteo` | Open-Meteo 예보(기상청 키 미설정 시 폴백) | `—` | **보조(별도 점검)** |  | 0 |  |  | [스펙](docs/datasets/openMeteo.md) |
| X | `seoulCity` | 서울시 실시간 도시데이터(올림픽공원 POI127) | `SEOUL_OPEN_API_KEY` | **live** | — | 13 | 2026-11-30 |  | [스펙](docs/datasets/seoulCity.md) |
| X | `publicParking` | 서울시 공영주차장 안내·실시간 주차대수 + 송파구 주차장정보(공원 근처) | `SEOUL_OPEN_API_KEY` | **live** | — | 22 |  | 2026-11-28 | [스펙](docs/datasets/publicParking.md) |
| X | `seoulSubway` | 서울 지하철 실시간 도착정보 | `SEOUL_SUBWAY_API_KEY / SEOUL_OPEN_API_KEY` | **live** | — | 5 |  |  | [스펙](docs/datasets/seoulSubway.md) |

## 엔드포인트 확인 메모
- 종목정보(15144839)·편의시설(15089799)·입출차(15138735)는 data.go.kr 활용신청 승인 내역의 Swagger 로 확인 후 연결(2026-11-27)
- 편의시설은 서울올림픽기념국민체육진흥공단 제공이라 보조(X)로 분류
