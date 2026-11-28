# 챗봇 홀드아웃 평가 세트 (20문항)

- **만든 이**: 챗봇 규칙 코드(`lib/chat/`, `app/api/chat/`), 기존 40문항(`eval/chat/questions.jsonl`), 이전 결과(`results-*.json`, `docs/chat-eval.md`), 평가 스크립트, 결정 기록, git 이력을 **보지 않은** 에이전트. 챗봇이나 도구를 실행해 답을 미리 보지도 않았습니다. 정답은 저장된 데이터 파일을 직접 읽고 확인했습니다.
- **고정 조건**: 오프라인(저장본만), 지금 = 2026-11-29 15:00 KST(일요일), 날씨는 `eval/chat/weather.json`(2026-11-29 ~ 12-03 예보).
- **문항 수**: 영어 8 · 일본어 4 · 중국어 4 · 한국어 4 = 20문항. 함정 4문항(en 1 · ja 1 · zh 1 · ko 1): 남은 좌석 수(h-en-08), 예보 범위 밖 날씨(h-ja-04), 데이터에 없는 공연(h-zh-04), P1 주차장 정확한 빈자리 수(h-ko-04).
- **형식**: `questions.jsonl` 한 줄에 한 문항 — `id, lang, topic, q, expectTools, must`(모두 맞아야 하는 정규식, 대소문자 무시)`, truth`(확인한 파일·레코드)`, trap`.

## 정답 확인에 읽은 파일

- `data/processed/kopis.json`, `perf.json`, `events.json`, `eventsEn.json` (공연 일정·시각·러닝타임; BLACKPINK 부재 확인에 `event-days.json`, `kopis-history-2025.json` 도 검색)
- `data/processed/venueAccess.json` (역→공연장 도보·계단 없는 길, 귀가 경로)
- `data/processed/exit-model.json` (출차 대기 곡선)
- `eval/chat/weather.json` (고정 예보)
- `data/processed/facilities.json` (흡연구역·화장실)
- `data/processed/faq.json` (드론·주차요금·유실물 안내센터)
- `data/processed/lostItems.json` (습득물)
- `data/processed/poolCourses.json`, `nearbyFacilities.json`, `pool.json`, `skating.json`, `skatingEvents.json`, `soccer.json`, `sportsCenter.json`, `sportsItems.json`, `sportsEvents.json` (생활체육)
- `data/processed/parkingCongestion.json`, `publicParking.json`, `parkingFiles.json` (주차 — 구역별 빈자리 수가 없음을 확인)
- `data/processed/lawn.json`, `courses.json` (산책 코스 보조)
- 도구 이름·반환값 파악용: `lib/tools/index.ts`, `events.ts`, `access.ts`, `exit.ts`, `lost.ts`, `facilities.ts`, `faq.ts`, `weather.ts`, `course.ts`(산책 코스 템플릿 = h-en-07 정답 근거), `local.ts`, `parking.ts`
- 기타: `lib/model/kopisSchedule.ts`(요일별 시각 해석), `lib/time.ts`(요일·공휴일), `lib/data/venues.ts`(공연장 규모), `lib/data/venueAccess.ts`, `lib/data/freshness.ts`
