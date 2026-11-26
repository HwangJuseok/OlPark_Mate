# DATA_STATUS — 활용 데이터 현황

> 자동 생성: `npx tsx scripts/gen-docs.ts` (생성 시각 2026-11-26T22:42:01.020Z)
> 런타임 실제 상태(키 입력 여부·API 응답)는 앱의 **/developers** 와 **/admin → 데이터 품질 리포트**에서 실시간으로 확인할 수 있습니다.

**한국체육산업개발 데이터 34종 연결** — live 1 · file 10 · fixture 23 · 미연결 0
(타 기관 보조 데이터 4종 별도)

상태 정의
- **live**: 실시간 API 호출 (실패 시 자동으로 file → fixture 폴백)
- **file**: data.go.kr 파일데이터 원본(`data/raw`)을 가공한 `data/processed/<key>.json`
- **fixture**: 키 승인 전 샘플(`data/fixtures/<key>.json`). 화면에 '샘플' 배지 표시. 키 입력 시 코드 변경 없이 live 로 전환

| 등급 | key | 데이터 | 유형 | 상태 | 비고 | 스펙 |
|---|---|---|---|---|---|---|
| S | `linked` | 올림픽공원 차량입출차·공연·날씨 연계 데이터 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/linked.md) |
| S | `inout` | 올림픽공원 입출차정보(전체구역, 2025) | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/inout.md) |
| S | `parkingLive` | 실시간 주차현황 | api | **live** | 공개 키로 실시간 호출 | [상세](docs/datasets/parkingLive.md) |
| S | `parkingCongestion` | 주차장 혼잡도 정보 | file | **file** | data.go.kr 파일데이터 원본 가공 | [상세](docs/datasets/parkingCongestion.md) |
| S | `eventsEn` | 영문 공연정보 | file | **file** | data.go.kr 파일데이터 원본 가공 | [상세](docs/datasets/eventsEn.md) |
| S | `events` | 올림픽공원 공연정보 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/events.md) |
| S | `rentals` | 올림픽공원 대관정보 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/rentals.md) |
| S | `operations` | 올림픽공원 운영현황(입장객·주차장) | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/operations.md) |
| S | `lostItems` | 올림픽공원 및 미사경정공원 유실물 정보 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/lostItems.md) |
| A | `faq` | 자주 묻는 질문정보 | file | **file** | data.go.kr 파일데이터 원본 가공 | [상세](docs/datasets/faq.md) |
| A | `notices` | 공지사항 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/notices.md) |
| A | `news` | 올팍소식 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/news.md) |
| A | `posters` | 공연 포스터 정보 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/posters.md) |
| A | `trees` | 올림픽공원 수목정보 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/trees.md) |
| A | `roseSquare` | 올림픽공원 장미광장 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/roseSquare.md) |
| A | `ecoGallery` | 생태공원 갤러리 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/ecoGallery.md) |
| A | `photoGallery` | 포토 갤러리 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/photoGallery.md) |
| A | `lawn` | 잔디시설정보 | file | **file** | data.go.kr 파일데이터 원본 가공 | [상세](docs/datasets/lawn.md) |
| B | `skating` | 올림픽공원 스케이트장 정보 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/skating.md) |
| B | `skatingEvents` | 스케이트장 이벤트 정보 | file | **file** | data.go.kr 파일데이터 원본 가공 | [상세](docs/datasets/skatingEvents.md) |
| B | `tennis` | 테니스장 예약현황 | api | **fixture** | KSPO_TENNIS_API_KEY 입력 시 live | [상세](docs/datasets/tennis.md) |
| B | `pool` | 올림픽수영장 정보 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/pool.md) |
| B | `poolCourses` | 올림픽수영장 강좌정보 | file | **file** | data.go.kr 파일데이터 원본 가공 | [상세](docs/datasets/poolCourses.md) |
| B | `sportsCenter` | 올림픽공원 스포츠센터 정보 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/sportsCenter.md) |
| B | `sportsCourses` | 올림픽스포츠센터 강좌정보 | file | **file** | data.go.kr 파일데이터 원본 가공 | [상세](docs/datasets/sportsCourses.md) |
| B | `bundang` | 분당올림픽스포츠센터 정보 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/bundang.md) |
| B | `bundangCourses` | 분당스포츠센터 강좌정보 | file | **file** | data.go.kr 파일데이터 원본 가공 | [상세](docs/datasets/bundangCourses.md) |
| B | `ilsan` | 일산올림픽스포츠센터 정보 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/ilsan.md) |
| B | `ilsanCourses` | 일산스포츠센터 강좌정보 | file | **file** | data.go.kr 파일데이터 원본 가공 | [상세](docs/datasets/ilsanCourses.md) |
| B | `sportsEvents` | 스포츠센터 이벤트 정보 | file | **file** | data.go.kr 파일데이터 원본 가공 | [상세](docs/datasets/sportsEvents.md) |
| B | `soccer` | 올팍축구장 정보 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/soccer.md) |
| B | `courses` | 올림픽공원 교육강좌정보 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/courses.md) |
| B | `library` | 올림픽공원(지샘터) 도서정보 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/library.md) |
| B | `monthlyMembers` | 스포츠센터 월회원 이용현황 | link | **fixture** | KCISA_API_KEY 입력 시 live | [상세](docs/datasets/monthlyMembers.md) |
| X | `kmaForecast` | 기상청 단기예보(동네예보) | api | **—** | KMA_KEY 또는 DATA_GO_KR_KEY 입력 시 live | [상세](docs/datasets/kmaForecast.md) |
| X | `openMeteo` | Open-Meteo 예보(기상청 키 미설정 시 폴백) | api | **live** |  | [상세](docs/datasets/openMeteo.md) |
| X | `seoulCity` | 서울시 실시간 도시데이터(올림픽공원 POI127) | api | **—** | SEOUL_OPEN_API_KEY 입력 시 live | [상세](docs/datasets/seoulCity.md) |
| X | `seoulSubway` | 서울 지하철 실시간 도착정보 | api | **—** | SEOUL_SUBWAY_API_KEY 또는 SEOUL_OPEN_API_KEY 입력 시 live | [상세](docs/datasets/seoulSubway.md) |

## 키 승인 후 할 일
1. `.env.local`(또는 Vercel 환경변수)에 `KCISA_API_KEY` 입력 → fixture 19종이 자동으로 live 전환
2. `npx tsx scripts/fetch-kcisa.ts inout linked` 로 입출차 240만 건·연계 데이터 수집 → `npx tsx scripts/build-exit-model.ts` 로 출차 모델 재생성
3. `npx tsx scripts/gen-docs.ts` 로 이 문서 갱신
