# 저장본(data/processed) 전면 갱신 기록 — 2026-11-30 (D-078)

갱신 전에 **보호 목록**을 먼저 확정했다. 보호 파일은 이번 갱신에서 한 바이트도 바꾸지 않는다(검증 결과·사전 고정 해시·모델 입력이 바뀌면 안 되기 때문). 애매한 것은 보호 쪽으로 넣었다.
근거 열은 `grep -o "data/(processed|validation|raw|live-scoring)/…"` 으로 각 스크립트·문서·모델 코드에서 찾은 참조다.

## 1. 보호 목록 (절대 바꾸지 않음)

### 1-1. 사전 등록 계획·실전 채점이 가리키는 파일
| 파일 | 근거 |
|---|---|
| `docs/analysis-plan/*` (HASHES.md, nowcast.md, ops-targets.md, tour-day1.md, robustness.md, chat-holdout.md, chat-holdout2.md) | sha256 사전 고정(HASHES.md) — 수정 금지 문서 |
| `docs/live-scoring/*` | 실전 채점 규칙·결과(해시 고정 포함) — 수정 금지 문서 |
| `data/live-scoring/2026-11-29.prediction.json` | `docs/live-scoring/2026-11-29.md` 에 sha256 고정(f7b3e69f…) |
| `data/live-scoring/2026-11-29.csv`, `.nowcast.json`, `.result.json` | 실전 채점 기록·결과; `.result.json` 은 `check-numbers.ts`·`build-validation-summary.ts` 입력 |
| `data/processed/nowcast-model.json` | `docs/live-scoring/2026-11-29-nowcast.md` 에 sha256 고정(7a7872f8…); `run-nowcast`·`validate-nowcast`·`robustness`·`lib/model/opsModels.ts` 입력 |
| `data/processed/exit-samples.json` | `docs/live-scoring/2026-11-29-rules.md`(표본 95개); `validate-exit-model`·`validate-nowcast`·`_nowcast-core`·`review-checks`·`data-coverage`·`live-predict` 입력 |
| `data/processed/kopis.json` | `docs/live-scoring/2026-11-29-rules.md` 근거 파일(PF301499); `live-predict.ts` 입력 |
| `data/processed/perf.json` | `docs/live-scoring/2026-11-29-rules.md` 근거 파일(B0445159) |

### 1-2. `data/validation/*` 전부
| 파일 | 근거 |
|---|---|
| `data/validation/occ10-2025.csv`, `entries-hourly-2025.csv`, `meta.json`, `README.md` | `validate:all` 이 원본(data/raw/inout2025.csv) 없이 돌 때 읽는 집계본(`_occ3.ts`, `build-validation-data.ts`) |

### 1-3. 출차 모델·나우캐스트·혼잡 확률 학습·검증의 입력과 산출물
| 파일 | 근거 |
|---|---|
| `exit-model.json` | `build-exit-model` 출력, `lib/model/load.ts`·`lib/model/types.ts` 입력(출차 모델) |
| `exit-samples-2024.json` | `validate-exit-model` 입력 |
| `exit-validation.json` | `validate-exit-model` 출력; `check-numbers`·`review-checks`·`build-validation-summary` 입력 |
| `inout.json` | `build-exit-model` 출력(일별 요약, basis real); 어댑터 `inout` 저장본·운영자 화면 |
| `_inout-incomplete-days.json` | `build-exit-model` 출력; `calibrate-parking`·`validate-nowcast`·`data-coverage`·`_nowcast-core`·`process-linked` 입력 |
| `_inout2025-profile.json` | `inout2025-profile.ts` 출력(원본 진단) |
| `linked.json` | `process-linked` 출력; `build-exit-model`·`validate-ops`·`robustness`·`data-coverage`·`inout2025-profile`·`validate-linked` 입력 |
| `_quality-linked.json`, `_validate-linked.json` | 연계 데이터 진단(`process-linked`·`validate-linked` 출력) |
| `events.json`, `eventsEn.json` | `build-exit-model`(`loadEvents`) 공연 일정 입력; `eventsEn.json` 은 `make-fixtures.ts` 입력. (`events`·`eventsEn` 어댑터는 실시간이 되면 저장본을 쓰지 않으므로 화면 영향 없음) |
| `kopis-history-2025.json` | `fetch-kopis-history` 출력; `validate-nowcast`·`_nowcast-core`·`lib/model/opsModels.ts` 입력 |
| `nowcast-interval.json` | `robustness` 입력 |
| `nowcast-validation.json` | `validate-nowcast` 출력; `robustness`·`review-checks`·`build-validation-summary`·`check-numbers` 입력 |
| `full-model.json` | `validate-ops`·`lib/model/opsModels.ts` 입력(혼잡 확률) |
| `ops-validation.json` | `validate-ops` 출력; `robustness`·`review-checks`·`build-validation-summary`·`check-numbers` 입력 |
| `robustness.json` | `robustness` 출력; `review-checks`·`build-validation-summary`·`check-numbers` 입력 |
| `review-checks.json` | `review-checks` 출력; `build-validation-summary`·`check-numbers` 입력 |
| `parking-calibration.json` | `calibrate-parking` 출력; `parkingLive` 어댑터(혼잡률 분모)·`check-numbers`·`parking-scope-compare` 입력 |
| `parkingCongestion.json` | `calibrate-parking` 입력(혼잡·만차 임계값). odcloud 로 다시 받을 수 있지만 임계값 재계산을 막기 위해 보호 |
| `event-days.json` | `data-coverage` 출력; `robustness` 입력 |

### 1-4. TMAP 저장본·경로
| 파일 | 근거 |
|---|---|
| `venueAccess.json` (비공개, git 미추적) | TMAP·SK 응답(D-072: 공개 저장소에 두지 않음, 환경 변수로 복원) |
| `venueAccess.public.json` | 공개 대체 파일(stub) |
| `venue-routes.geojson` | OSM 사전 계산 경로(`build-osm-routes.ts`, D-075) |

### 1-5. 재생성할 수 없거나 별도 원본이 필요한 가공본(애매 → 보호)
| 파일 | 근거 |
|---|---|
| `ecoPhotos.json` | `process-eco-gallery.ts`(134MB 비정형 사진 원본, 저장소에 없음) |
| `parkingFiles.json` | `process-parking-files.ts`(구청 주차장 CSV 원본, 공원 근처 공영주차장 거리) — 이번 범위의 수집 경로(loadFresh) 밖 |
| `inout2025.json` | 연결 확인 1행(실데이터 아님) — 바꿔도 의미 없어 그대로 둠 |

### 1-6. 진단 파일(검증에 쓰이지 않음 — 갱신 가능)
`_api-status.json`(check-apis 출력, gen-docs 입력), `_quality-file.json`(process-raw 출력, gen-docs 입력), `_odcloud-probe.json`(probe-odcloud 출력).

## 2. 갱신 대상 (보호 목록 밖의 저장본)
| 수집 경로 | 파일 |
|---|---|
| `snapshot-live.ts`(문화데이터광장 어댑터 `loadFresh`, live 성공 때만 저장) | bundang, courses, ecoGallery, ilsan, library, lostItems(D-077 새 수집 경로), news, notices, photoGallery, pool, rentals, roses, roseSquare, skating, soccer, sportsCenter |
| `snapshot-live.ts <key>`(그 밖의 실시간 어댑터) | nearbyFacilities, publicParking |
| `process-raw.ts`(odcloud → 정규화; 보호 파일 eventsEn·parkingCongestion 은 되돌림) | faq, lawn, skatingEvents, sportsEvents, poolCourses, sportsCourses, bundangCourses, ilsanCourses, monthlyParking, hotNews, facilities, realistic, sportsItems |
| 저장본 없음(늘 샘플) | operations, monthlyMembers — 원천에 수치가 없어 live 가 비어 저장본을 만들 수 없다(기관 이슈) |

덮어쓰기 조건(모두 만족할 때만): 새 응답이 live 성공 · 건수 0 아님 · 정규화 형식 검사(항목 키 집합이 기존과 같음) 통과 · 건수가 30% 이상 줄면 원인 확인 뒤 결정. 더 나쁜 응답(빈 값·오류·샘플)이면 기존 파일 유지.

## 3. 갱신 결과 (`scripts/refresh-report.ts <백업 폴더>` 출력, 2026-11-30 13시 KST)
수집: `snapshot-live.ts`(문화데이터광장 16종 + nearbyFacilities·publicParking, 호출 간격 5초·한 줄) · `process-raw.ts`(odcloud 15종, 차례로) · `check-apis.ts`(상태 점검 → `_api-status.json`). 보호 파일 중 `process-raw` 가 다시 쓴 eventsEn·parkingCongestion 과 `validate:all` 이 다시 쓴 검증 출력 6개는 백업본으로 되돌렸다(검증 출력은 생성 시각 외 같음을 확인한 뒤).

**교체 33 · 유지(변화 없음) 1 · 되돌림 0 · 보호 30** — 되돌림 0: 새 응답이 모두 live 성공·건수 0 아님·항목 키 집합 같음이었고, 건수가 30% 이상 준 파일은 없다(lostItems 는 50 → 294 로 늘었다: D-077 새 수집 경로가 마지막 1,000행 구간을 받아 2012~2026년 고유 공고 294건). 게시판형(pool·skating·soccer·sportsCenter·photoGallery)의 "최신 날짜"는 regDate(적재 시각)라 11-28 → 11-30 으로 바뀌었을 뿐 글은 같다.

| 파일 | 판정 | fetchedAt 전 → 후 | 건수 전 → 후 | 최신 날짜 전 → 후 | 이유 |
|---|---|---|---|---|---|
| _api-status.json | 교체(진단) | 검증에 쓰이지 않는 진단 파일(gen-docs 입력) — 조건 검사 대상 아님 | | | |
| _inout-incomplete-days.json | 보호 | 그대로 | | | |
| _inout2025-profile.json | 보호 | 그대로 | | | |
| _odcloud-probe.json | 유지 | 변화 없음 | | | |
| _quality-file.json | 교체(진단) | 검증에 쓰이지 않는 진단 파일(gen-docs 입력) — 조건 검사 대상 아님 | | | |
| _quality-linked.json | 보호 | 그대로 | | | |
| _validate-linked.json | 보호 | 그대로 | | | |
| bundang.json | 교체 | 2026-11-28 → 2026-11-30 | 50 → 50 | 2023-01-05 → 2023-01-05 | 조건 충족 |
| bundangCourses.json | 교체 | 2026-11-28 → 2026-11-30 | 313 → 313 | 2026-12-01 → 2026-12-01 | 조건 충족 |
| courses.json | 교체 | 2026-11-28 → 2026-11-30 | 46 → 46 | — → — | 조건 충족 |
| ecoGallery.json | 교체 | 2026-11-28 → 2026-11-30 | 268 → 268 | — → — | 조건 충족 |
| ecoPhotos.json | 보호 | 그대로 | | | |
| event-days.json | 보호 | 그대로 | | | |
| events.json | 보호 | 그대로 | | | |
| eventsEn.json | 보호 | 그대로 | | | |
| exit-model.json | 보호 | 그대로 | | | |
| exit-samples-2024.json | 보호 | 그대로 | | | |
| exit-samples.json | 보호 | 그대로 | | | |
| exit-validation.json | 보호 | 그대로 | | | |
| facilities.json | 교체 | 2026-11-28 → 2026-11-30 | 161 → 161 | — → — | 조건 충족 |
| faq.json | 교체 | 2026-11-28 → 2026-11-30 | 49 → 49 | 2026-08-19 → 2026-08-19 | 조건 충족 |
| full-model.json | 보호 | 그대로 | | | |
| hotNews.json | 교체 | 2026-11-28 → 2026-11-30 | 126 → 126 | 2032-07-31 → 2032-07-31 | 조건 충족 |
| ilsan.json | 교체 | 2026-11-28 → 2026-11-30 | 50 → 50 | 2026-11-23 → 2026-11-23 | 조건 충족 |
| ilsanCourses.json | 교체 | 2026-11-28 → 2026-11-30 | 359 → 359 | 2026-12-01 → 2026-12-01 | 조건 충족 |
| inout.json | 보호 | 그대로 | | | |
| inout2025.json | 보호 | 그대로 | | | |
| kopis-history-2025.json | 보호 | 그대로 | | | |
| kopis.json | 보호 | 그대로 | | | |
| lawn.json | 교체 | 2026-11-28 → 2026-11-30 | 7 → 7 | — → — | 조건 충족 |
| library.json | 교체 | 2026-11-28 → 2026-11-30 | 100 → 100 | — → — | 조건 충족 |
| linked.json | 보호 | 그대로 | | | |
| lostItems.json | 교체 | 2026-11-28 → 2026-11-30 | 50 → 294 | 2024-12-17 → 2026-11-18 | 조건 충족 |
| monthlyParking.json | 교체 | 2026-11-28 → 2026-11-30 | 72 → 72 | — → — | 조건 충족 |
| nearbyFacilities.json | 교체 | 2026-11-28 → 2026-11-30 | 908 → 908 | — → — | 조건 충족 |
| news.json | 교체 | 2026-11-28 → 2026-11-30 | 50 → 50 | 2024-12-17 → 2024-12-17 | 조건 충족 |
| notices.json | 교체 | 2026-11-28 → 2026-11-30 | 50 → 50 | 2021-02-24 → 2021-02-24 | 조건 충족 |
| nowcast-interval.json | 보호 | 그대로 | | | |
| nowcast-model.json | 보호 | 그대로 | | | |
| nowcast-validation.json | 보호 | 그대로 | | | |
| ops-validation.json | 보호 | 그대로 | | | |
| parking-calibration.json | 보호 | 그대로 | | | |
| parkingCongestion.json | 보호 | 그대로 | | | |
| parkingFiles.json | 보호 | 그대로 | | | |
| perf.json | 보호 | 그대로 | | | |
| photoGallery.json | 교체 | 2026-11-28 → 2026-11-30 | 50 → 50 | 2026-11-28 → 2026-11-30 | 조건 충족 |
| pool.json | 교체 | 2026-11-28 → 2026-11-30 | 50 → 50 | 2026-11-28 → 2026-11-30 | 조건 충족 |
| poolCourses.json | 교체 | 2026-11-28 → 2026-11-30 | 281 → 281 | 2026-12-01 → 2026-12-01 | 조건 충족 |
| publicParking.json | 교체 | 2026-11-28 → 2026-11-30 | 22 → 22 | — → — | 조건 충족 |
| realistic.json | 교체 | 2026-11-28 → 2026-11-30 | 14 → 14 | — → — | 조건 충족 |
| rentals.json | 교체 | 2026-11-28 → 2026-11-30 | 717 → 717 | — → — | 조건 충족 |
| review-checks.json | 보호 | 그대로 | | | |
| robustness.json | 보호 | 그대로 | | | |
| roseSquare.json | 교체 | 2026-11-28 → 2026-11-30 | 182 → 182 | — → — | 조건 충족 |
| roses.json | 교체 | 2026-11-28 → 2026-11-30 | 182 → 182 | — → — | 조건 충족 |
| skating.json | 교체 | 2026-11-28 → 2026-11-30 | 11 → 11 | 2026-11-28 → 2026-11-30 | 조건 충족 |
| skatingEvents.json | 교체 | 2026-11-28 → 2026-11-30 | 23 → 23 | 2015-02-01 → 2015-02-01 | 조건 충족 |
| soccer.json | 교체 | 2026-11-28 → 2026-11-30 | 50 → 50 | 2026-11-28 → 2026-11-30 | 조건 충족 |
| sportsCenter.json | 교체 | 2026-11-28 → 2026-11-30 | 50 → 50 | 2026-11-28 → 2026-11-30 | 조건 충족 |
| sportsCourses.json | 교체 | 2026-11-28 → 2026-11-30 | 1344 → 1344 | 2026-06-01 → 2026-06-01 | 조건 충족 |
| sportsEvents.json | 교체 | 2026-11-28 → 2026-11-30 | 301 → 301 | 2026-06-17 → 2026-06-17 | 조건 충족 |
| sportsItems.json | 교체 | 2026-11-28 → 2026-11-30 | 375 → 375 | 2025-06-16 → 2025-06-16 | 조건 충족 |
| venueAccess.json | 보호 | 그대로 | | | |
| venueAccess.public.json | 보호 | 그대로 | | | |

## 4. 재검증
- **validate:all**: 검증 출력 JSON 7개(exit-validation·nowcast-validation·ops-validation·robustness·review-checks·parking-calibration·event-days)를 생성 시각 키를 뺀 뒤 비교 → **모두 같음**(event-days 는 바이트까지 같음). docs 7개(data-coverage·exit-curve-validation·leakage-check·nowcast-validation·ops-validation·review-checks·tour-day1)는 생성 시각 1줄만 달라 되돌렸다. 보호 목록 오류 없음.
- **check-numbers**: 42개 수치 모두 일치(모델·검증 수치는 보호 파일이라 바뀌지 않음).
- **npm test**: 117/117(기준 102 + D-077 15).
- **골든(도구 75건)**: 다른 호출 35건을 `tools-golden.ts --check --diff` 로 분류했다. 모두 **(a) 데이터가 새로워져 값만 바뀜**(data 키 집합 같음, 배열 항목의 키 합집합 같음, 빈 결과·오류로 퇴보 0건) → 골든을 다시 만들었다. (b)·(c) 0건.

| 도구 | 호출 | 바뀐 것 | 분류 |
|---|---|---|---|
| get_notices · get_crowd_calendar · get_local_sports(nearby) · suggest_park_course | 4+4+1+4 | `sources[].note` 의 스냅샷 날짜(2026-11-28 → 11-30)만 | (a) |
| get_park_news | 4 | 위 + `items[].date`(올팍소식 regDate = 적재 시각이 11-30 으로) | (a) |
| get_parking_status | 4 | 근처 공영주차장 `free`·`parked`·`updatedAt`(서울시 실시간 대수 스냅샷) | (a) |
| get_local_sports(pool·center) | 4+1 | 수영장 공지 43 → 44건, 스포츠센터 공지 95 → 93건(글 교체), 항목별 선택 필드(imageUrl·summary) 유무가 글마다 다름 — 필드 합집합은 같음 | (a) |
| search_lost_items | 5 | 유실물 50 → 294건: entries 31 → 55 / 52 → 100, notices 0 → 10, items 24 → 30 | (a) |
| get_data_quality_report | 4 | `rows[].count`(lostItems 50 → 294) | (a) |
- **배포 확인(push 뒤)**: 배포 MCP 골든 3건 일치 · /developers 데워진 인스턴스 live 40(변화 없음), 처음 뜬 인스턴스는 8초 설계 때문에 perf·sportsCenter 가 저장본으로 보임 · 유실물은 저장본 totalCount 씨앗으로 처음 뜬 인스턴스도 1회 호출(live 확인 3/3).
