# 검증 단서 — README 에서 옮긴 결정 번호·세부 기록

README 첫 화면을 결과가 바로 읽히도록 줄이면서 본문에서 옮긴 내용입니다. 결정 기록 원문은 [decisions.md](decisions.md)(D-001 ~ D-086), 제출 서류용 사실 모음은 [submission-facts.md](submission-facts.md)에 있습니다.

## 1. 결정 번호 색인(README 절별)

| README 절 | 내용 | 결정 |
|---|---|---|
| 무엇을 하나요 · 활용 데이터 | 값을 받을 수 없던 3종(테니스장 예약현황 · 스포츠센터 월회원 이용현황 · 공연 포스터 정보)을 목록에서 뺌 | [D-082](decisions.md) |
| 무엇을 하나요 · 활용 데이터 | 11개 기관 공동 제공 '한국문화정보원 외_공연정보(통합)'을 다른 기관 데이터로 옮김, `keyword` 로 한국체육산업개발 연계분만 조회 | [D-083](decisions.md) |
| 무엇을 하나요 · 활용 데이터 | SK오픈API(TMAP)는 무료 한도가 작아 챗봇·도구는 `scripts/build-venue-access.ts` 저장본만 읽음 | [D-049](decisions.md) · [D-051](decisions.md) |
| 활용 데이터 · 알려진 한계 · 라이선스 | TMAP 저장본은 약관을 고려해 공개 저장소에 두지 않고 배포 환경 변수 `VENUE_ACCESS_B64` 로 복원. 공개 저장소만 받으면 대체 파일로 동작하고 TMAP 값이 필요한 테스트·골든 비교는 건너뜀 | [D-072](decisions.md) |
| 출차 모델 정확도 | 2025 입출차 원본이 잘린 131일(8·9·11·12월이 65,534행에서 끊김)을 빼고 학습 | [D-026](decisions.md) |
| 출차 모델 정확도 | 지하철 역 혼잡·배차 대기는 가정값(서울시 시간대별 승하차가 월 합계라 행사일을 나눌 수 없음) | [D-057](decisions.md) |
| 출차 모델 정확도 · 운영 | 실시간 주차: 세 구역 분모 3,073대·혼잡 42%·만차 55%, 심야·이른 아침 판단 보류, 낮 시간 장기 주차 추정분 보정 | [D-084](decisions.md) · [D-085](decisions.md), [parking-scope.md](parking-scope.md) |
| 알려진 한계 | 역·안내센터 이름 4개 언어 표 고정, FAQ '원문(한국어)' 표시, 챗봇·도구 수정(없는 공연은 일정 전체를 찾아 '없다'고 답 등) | [D-082](decisions.md) |
| 알려진 한계 | 콜드 스타트 대응: 누르는 순간 진행 표시줄·스켈레톤, 외부 API 2.5초 안에 응답 없으면 저장본 | [D-073](decisions.md) |
| 아키텍처 | 느린 API 는 저장본을 먼저 보여 주고 응답 뒤에 갱신(첫 로딩 15~25초 → 0.1초 안) | [D-039](decisions.md) |
| 운영 | 월간 갱신 워크플로를 심사 기간에 꺼 둔 이유와 다시 켜는 방법 | [D-086](decisions.md) |
| 운영 | 출차 모델은 2025 원본이 있을 때만 다시 만듦 | [D-048](decisions.md) |
| 운영 | 챗봇 하루 예산 상한과 같은 질문 응답 캐시 | [D-019](decisions.md) |
| AI 도우미 정확도 | 유실물 보관 상태(안내센터 보관 / 경찰서 이관 / 확인 필요) 판정 | [D-080](decisions.md) |

## 2. SPEC 대비 변경

| SPEC 대비 변경 | 이유 |
|---|---|
| Next.js 16, Cache Components 비활성 | 쿠키 기반 다국어와 외부 API 폴백에서 캐싱을 예측할 수 있게 ([D-003](decisions.md)) |
| `KCISA_*` 환경변수 추가 | 한국체육산업개발 LINK형 API가 문화데이터광장 키(API마다 따로)로만 호출됨 ([D-002](decisions.md), [D-043](decisions.md)) |
| Open-Meteo 폴백 추가 | 기상청 키가 없어도 날씨·우천 경고가 동작 ([D-007](decisions.md)) |
| i18n URL 접두어 없음 | SPEC 경로(`/chat`, `/exit` 등) 유지, 언어는 쿠키로 선택 ([D-004](decisions.md)) |
| 출차 모델: 합성 데이터 → 2025 실데이터 | 처음엔 입출차 원본이 키 승인 대상이라 합성 데이터로 시연([D-010](decisions.md)), 키 승인 후 2025년 원본 2,411,225건(잘린 131일 제외 후 학습 2,259,594건)으로 재학습([D-026](decisions.md)) |

## 3. AI 도우미 재실행 기록과 판정 메모

README 의 대표 수치는 holdout-2 처음 실행(2026-11-29, 사전 계획 뒤 한 번) **12/13 · 함정 8/8** 입니다. 아래는 같은 문항·판정기·라우팅으로 다시 돌린 기록입니다. 2026-12-01 행은 holdout 답을 본 뒤 챗봇·도구를 고친 다음의 결과라 '처음 보는 문항' 측정이 아닙니다.

| 세트 | 언제·무엇을 본 뒤 썼나 | 함정 제외 정답 | 함정 '없다/모른다' |
|---|---|---|---|
| 데이터 갱신(2026-11-30) 후 재실행 — holdout-2 | 저장본 33개를 새로 받은 뒤 **같은 문항·판정·라우팅**으로 다시 실행. 위 대표 수치는 그대로 두고 따로 기록 | 11/13 (85%, [57.8, 95.7]) | 7/8 |
| 데이터 갱신(2026-11-30) 후 재실행 — holdout-1 | 같은 조건(2026-11-29 라우팅 수정이 반영된 현재 코드) | 11/13 (85%, [57.8, 95.7]) | 4/4 |
| 데이터 갱신(2026-11-30) 후 재실행 — 개발용 세트 | 같은 조건 | 32/35 (91%, [77.6, 97.0]) | 5/5 |
| 챗봇·도구 수정(2026-12-01) 뒤 — holdout-2 | 사용자 확인에서 나온 결함(없는 공연을 얼버무림, 묻지 않은 정정, 본문·카드 불일치, 역 이름 표기, 유실물 안내)을 고친 뒤 **같은 문항·판정·라우팅**으로 실행. 고치는 동안 holdout 답을 보았으므로 '처음 보는 문항' 측정이 아님 | 12/13 (92%, [66.7, 98.6]) | 8/8 |
| 챗봇·도구 수정(2026-12-01) 뒤 — holdout-1 | 같은 조건 | 11/13 (85%, [57.8, 95.7]) | 4/4 |
| 챗봇·도구 수정(2026-12-01) 뒤 — 개발용 세트 | 같은 조건 | 34/35 (97%, [85.5, 99.5]) | 5/5 |

2026-12-01 동결 직전 변경마다 다시 돌린 결과(문항·판정기·라우팅 그대로):

- 2026-12-01 **D-083**(공연정보 통합 분류·호출 방식) 뒤: 챗봇·도구 코드는 그대로이고 공연정보(통합)의 출처 이름·제공기관만 바뀌었다(평가는 저장본으로 돌아 공연 목록 자체는 같음 — 도구 골든에서 `data.events` 변화 0). holdout-1·holdout-2 는 D-082 와 같고, 개발용은 34 → 33/35: 바뀐 1문항(ja-08 "今、駐車場は混んでいますか？")은 주차 도구만 쓰는 질문으로 두 실행 모두 "ほぼ満車"라고 답했지만 이번 답에 판정 정규식(`69|混`)의 '混'이 없었다 — LLM 표현 차이, 이번 변경과 무관. 결과 `eval/chat/**/results-*-d083-2026-12-01.json`, `chat-eval*-d083-2026-12-01.md`.
- 2026-12-01 **D-084**(심야 주차 판단 보류, LLM 안내 1문장 추가) 뒤 재실행: 개발용 33/35 · 5/5, holdout-1 12/13 · 4/4, holdout-2 12/13 · 8/8 — 바뀐 문항(ko-02 출차 대기, ja-08 · h-en-01)은 LLM 변동으로 주차 판단 변경과 무관(평가는 '지금' 15:00 이라 보류 경로를 타지 않음). `eval/chat/**/results-*-d084-2026-12-01.json`.
- 2026-12-01 **D-085**(낮 시간 주차 장기 주차 추정분 보정, LLM 안내 1문장 추가) 뒤 재실행: 개발용 33/35 · 5/5, holdout-1 12/13 · 4/4, holdout-2 12/13 · 8/8 — 바뀐 문항은 개발용 2개(ja-02 공연 시작 시각: 답은 '17時'로 맞지만 판정 정규식이 `17:00|午後5時` 만 받음 → 틀림, ko-02 출차 대기: 24분 → 18분으로 맞음)로 모두 LLM 표현 변동, 주차 보정과 무관(평가는 저장본·'지금' 15:00 이라 실시간 대수가 없음). 판정기는 바꾸지 않았다. `eval/chat/**/results-*-d085-2026-12-01.json`.

- 판정 메모: 자동 판정 1건은 거짓 양성이었어요. 일본어 공연장 질문을 규칙 경로가 주제 밖으로 거절했는데, 정규식이 정답으로 잡았어요. 다른 1건은 거짓 음성이었어요(답 '4〜17°C'를 놓침). 바로잡아도 정답 수는 같아요. 결과를 본 뒤 고치지 않았어요 — [docs/chat-eval-holdout2.md](chat-eval-holdout2.md).
- 대표 수치(holdout-2 12/13)는 2026-11-29 한 번 실행의 것이고, 그 뒤 챗봇·도구는 2026-12-01 에 한 번 더 고쳤어요(없는 공연은 일정 전체를 찾아 '없다'고 답, 본문과 카드가 같은 목록, 역·안내센터 이름 4개 언어 표, 주차 혼잡 판단 — [D-082](decisions.md)). 고친 뒤의 결과는 위 표 아래 세 줄이고, 고치는 동안의 실행 네 번과 문항별 변화 이유는 [docs/chat-eval-holdout2.md](chat-eval-holdout2.md) 끝 절에 있어요. 도구 응답이 의도 없이 바뀌지 않았는지는 골든 파일로 확인해요(`npm run golden:check`, 도구 16종 75건 + 배포 MCP 3건 — 바꾼 응답은 항목별로 분류해 [docs/final-fix-2026-12-01.md](final-fix-2026-12-01.md)에 기록).
- 재실행(2026-11-30)에서 달라진 문항의 원인은 문항마다 적었어요([docs/chat-eval-holdout2.md](chat-eval-holdout2.md) 끝 절): 데이터가 새로워져 기대 답이 바뀐 것 2건(유실물 휴대폰 — 31건·2024년 → 55건·2026-09-27), 2026-11-29 라우팅 수정으로 규칙 → LLM 경로로 바뀐 문항의 표현 차이(판정기 거짓 음성: '17시', '安内センター' 오타, 'オリンピックパーク駅') 3건, LLM 거절 문구 차이 2건. 점수를 올리려고 라우팅·문항·판정기를 고치지 않았어요. 재실행 결과 파일은 `eval/chat/**/results-deployed-rerun-2026-11-30.json`, 원래 파일은 그대로예요. 유실물 보관 상태를 고친 뒤(D-080) 최종 점검에서 한 번 더 돌린 결과는 개발용 34/35·함정 4/5, holdout-1 11/13·4/4, holdout-2 11/13·8/8 이에요(`…-audit-2026-11-30.json`, LLM 답 변동과 원인은 각 문서 끝 절).

## 4. 데이터에서 찾은 큰 문제 3가지

1. **2025 입출차 원본 절단**: 8·9·11·12월이 정확히 **65,534행**에서 끊겼습니다. 8·9월은 한 달 내내 하루 약 2,200건(평소 약 9,600건의 23%)만 남았고, 11·12월은 1~7일만 있으며, 7·8·9월은 말일 기록이 없습니다(`scripts/inout2025-profile.ts`). 그래서 하루 입차가 중앙값의 40% 미만인 **131일**을 빼고 완전한 날만 학습했습니다 → 재제공 요청서 [docs/data-request-inout2025.md](data-request-inout2025.md).
2. **운영현황 API에 수치가 없음**: 응답에 항목명만 있고 값이 비어 있어 예시 데이터로 대신합니다(스포츠센터 월회원 이용현황은 2015 백서 목차 31,968건뿐이라 활용 데이터에서 뺐습니다).
3. **공지 날짜가 일괄 적재일**: 분당 스포츠센터 공지 50건이 모두 2023-01-05 같은 적재 날짜라 옛 글이 최신처럼 보입니다 → 제목에 적힌 연도로 걸러 냅니다(`lib/data/freshness.ts`).

## 5. 목록에서 뺀 데이터와 화면에서 뺀 것

**목록에서 뺀 3종**(2026-12-01): 테니스장 예약현황(기관이 따로 발급하는 키를 받을 수 없어 샘플뿐이었음 — 생활체육 테니스장 탭은 전국체육시설 정보의 근처 공공 테니스장을 보여 줌) · 스포츠센터 월회원 이용현황(응답이 2015 백서 목차 31,968건뿐, 회원 수 없음) · 공연 포스터 정보(목록의 링크가 오류 페이지라 연결한 적 없음 — 포스터는 KOPIS에서 받음). 세 건 모두 [기관에 알릴 내용](data-feedback.md)에는 남겨 두었습니다.

**실시간으로 받지만 화면에서 뺀 것**:
- 분당 스포츠센터 공지(2014~2021년 글뿐)
- 평생교육원 강좌(2015년 스케이트 강습뿐)
- 제목에 작년보다 오래된 연도가 적힌 공지(예: "2013년 겨울방학특강")

공지 날짜가 실제 작성일이 아니라 일괄 적재일이라 생긴 문제라, 지금 정보처럼 보이지 않게 빼고 뺐다는 사실을 화면에 적습니다(`lib/data/freshness.ts`). 데이터에서 발견한 문제는 [docs/data-feedback.md](data-feedback.md)에 정리했습니다.

## 6. 데이터 파이프라인과 점검 명령

수동 갱신 절차(월간 갱신 워크플로를 꺼 둔 동안): ① `gh workflow enable refresh-data && gh workflow run refresh-data`(또는 아래 파이프라인을 로컬에서) ② `npm test && npm run golden:check` — 골든이 다르면 바뀐 응답을 (a) 데이터 변화 · (b) 의도한 변경 · (c) 결함으로 나눠 (a)·(b)만 `npx tsx --conditions=react-server scripts/tools-golden.ts` 로 다시 만들고 (c)는 고친다 ③ `npx tsx scripts/check-numbers.ts && npm run build` 통과 뒤 커밋 → Vercel 재배포 ④ 심사 기간이면 `gh workflow disable refresh-data`.

```bash
BASE_URL=http://localhost:3101 npx tsx scripts/nav-feedback-check.ts        # 링크를 누른 뒤 200ms 안에 진행 표시줄·스켈레톤이 보이는지(느린 모바일 망 가정)
BASE_URL=http://localhost:3101 npx tsx --env-file=.env scripts/screenshots.ts  # README 스크린샷 재촬영
npx tsx --conditions=react-server scripts/audit-tools.ts && npx tsx --conditions=react-server scripts/audit-dates.ts   # 도구 16종 × 4개 언어 × 경계 인자, '지금'을 10개 시각으로 바꾼 날짜 논리 점검
BASE_URL=http://localhost:3101 npx tsx scripts/audit-mcp.ts            # MCP 규격·스키마·오류 응답·CORS 점검(키보드·오프라인은 audit-keyboard.ts, 챗봇 점검용 질문은 audit-chat.ts)
```

데이터 파이프라인
```bash
node scripts/fetch-filedata.mjs                 # data.go.kr 파일데이터 → data/raw
npx tsx scripts/process-raw.ts                  # 정규화 → data/processed (+ 품질 진단)
npx tsx --env-file=.env scripts/process-parking-files.ts --api   # 송파·강동구 주차장(전국주차장 API, 실패하면 CSV)
npx tsx --conditions=react-server --env-file=.env scripts/snapshot-live.ts   # 실시간 API 저장본(장애 시 폴백용)
npx tsx --env-file=.env scripts/build-venue-access.ts   # 역→공연장 도보·엘리베이터(저장본에 없는 것만). 대중교통은 --transit=N (TMAP 하루 10회)
node scripts/ensure-venue-access.mjs --encode data/private/venueAccess.b64   # 위 저장본을 배포 환경 변수 VENUE_ACCESS_B64 값으로(공개 저장소에는 넣지 않음)
npx tsx scripts/fetch-kcisa.ts inout linked     # (키 필요) 입출차 2,411,225건 수집
npx tsx scripts/build-exit-model.ts             # 출차 모델 학습·검증(2025 원본이 없으면 기존 모델을 덮어쓰지 않음)
npx tsx --conditions=react-server --env-file=.env scripts/check-apis.ts && npx tsx scripts/gen-docs.ts   # DATA_STATUS.md, docs/datasets
BASE_URL=http://localhost:3000 npx tsx --env-file=.env scripts/screenshots.ts   # README 스크린샷 + 접근성 점검
BASE_URL=http://localhost:3000 npx tsx scripts/demo-gif.ts                       # 시연 GIF(screenshots/demo.gif)
```
