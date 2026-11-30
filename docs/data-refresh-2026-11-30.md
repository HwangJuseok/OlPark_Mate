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

## 3. 갱신 결과
(갱신 뒤 `scripts/refresh-report.ts` 출력으로 채움)
