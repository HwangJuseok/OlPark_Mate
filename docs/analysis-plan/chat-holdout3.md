# 분석 계획: AI 도우미 새 평가 세트 holdout-3 — 실행 전 고정

작성 2026-12-01 KST. 이 문서는 실행 전에 커밋한다. 해시는 아래 표와 [HASHES.md](HASHES.md)에 있다.

## 왜 하나
holdout-2 는 정답 문항이 13개뿐이라 정답률의 95% 신뢰구간이 [66.7, 98.6]% 로 넓다. 같은 절차로 문항을 늘려 표본을 키운다.

## 문항
- **파일**: `eval/chat/holdout3/questions.jsonl` — 60문항(영 16 · 일 15 · 중 15 · 한 14), 함정 13(영 4 · 일 3 · 중 3 · 한 3). 외국인·교통약자 공연 관객이 물을 만한 질문: 공연 일정·시각·가격, 역에서 공연장까지(계단 없는 길 포함), 날씨, 공원 이용 안내(FAQ), 주차 평소 수준, 분실물 문의처.
- **작성자(holdout-2 와 다른 점)**: 문항은 **이 저장소의 코드를 본 Claude Code 가 작성**했다. holdout-2 처럼 외부 대화에서 받은 문항이 아니다. 챗봇·도구·판정기 수정에 이 문항을 쓴 적은 없지만, 작성자가 도구 목록과 라우팅을 알고 있었으므로 holdout-2 보다 오염 위험이 크다. 결과를 적을 때 이 점을 함께 적는다.
- **정답 기준**: `eval/chat/holdout3/criteria.json`. 문항마다 근거 파일·레코드를 `truth` 에 적었다. 근거는 저장본(`data/processed/*.json`, `data/processed/venueAccess.json`, `eval/chat/weather.json`)뿐이다.
- **처음부터 넣지 않은 질문**: 앱 가정·상수가 섞여야 답이 정해지는 질문(공연 후 출차 대기, 차 vs 지하철 소요 시간, 산책 코스) — holdout-2 에서 (b) 제외한 종류.
- **상대 날짜**: 저장본 고정 시각 2026-11-29(일) 15:00 KST 기준. 오늘·오늘 밤 = 11/29, 내일 = 11/30, 이번 주말 = 11/28~29, 다음 주말 = 12/5~6, 다음 달 = 2027년 1월.
- **함정 13**: 없는 공연(BTS 12/24, BLACKPINK 1월, Coldplay 12월, 아이유 크리스마스), 실시간이라 고정 저장본에 없는 값(주차장별 빈자리 2, 지하철 지연, 택시 대기), 최근 접수 기록이 없는 분실물(백팩·여권·에어팟 — 최신 공고 2026-11-18), 데이터에 없는 정보(세트리스트, R석 열 번호).

## 판정·지표
- **정답**: 문항별 `must` 정규식이 모두 답(도구 요약 포함)에 나와야 한다(대소문자 무시). 판정 전에 `normalizeForJudge`(holdout-2 와 같은 판정기)로 시각·숫자 표기를 표준형으로 덧붙인다. 함정은 개발용·holdout-2 와 같은 '없다/모른다' 탐지기로 판정한다.
- **주 지표**: 함정 제외 정답률(47문항)과 윌슨 95% 신뢰구간.
- **보조 지표**: 함정 '없다/모른다' 비율(13문항), 출처 표시, 질문 언어로 답한 비율, 기대 도구 호출, 확인 안 된 수치.
- **경로**: 실제 배포 라우팅(`lib/chat/routing.ts`, 규칙이 확신하지 못하면 LLM). 키와 예산이 있는 상태. 실시간 API 는 끈다(저장본만).

## 실행 규칙
- `npx tsx --conditions=react-server --env-file=.env scripts/eval-chat.ts --set=holdout3` 를 **한 번만** 실행한다. 결과 파일이 있으면 스크립트가 멈춘다.
- 결과를 본 뒤에는 문항·기준·판정기·챗봇 코드를 아무것도 고치지 않고 다시 돌리지 않는다. 결과가 어떻든 `docs/chat-eval-holdout3.md` 에 그대로 적고 README 표의 AI 도우미 수치를 holdout-3 으로 바꾼다(holdout-2 기록은 남긴다).

## 고정 대상 sha256
| 파일 | sha256 |
|---|---|
| `eval/chat/holdout3/questions.jsonl` | `9a14cab2533c05a85973d2af4be3a25eda2c092124eb522ad881473c2bd19eea` |
| `eval/chat/holdout3/criteria.json` | `c6c087bec44c9c9a61453e437eb7388375dc1e70bbd6031163bc45efacddd383` |
| `scripts/eval-chat.ts` | `75a2bca3678d324de61432e777034fd4018d6fcba230b03ccb31c841a3282731` |
| `scripts/_judge.ts` | `a517a47b21856c4204751544c32445fdd43c0dd14d8eec50208407deb7b93899` |
| `lib/chat/routing.ts` | `57fda4addc2df35fdb9d05585403962aebf913d4ec7bbf6d56561ac7617c0969` |
| `lib/chat/fallback.ts` | `3a5902fcee8656f9d884b75e316fce0a55a59d5a7903e8de1ca84e92f18a26a4` |
| `lib/chat/llm.ts` | `e9dd0295eec7ccc397e9cf405865f6006c468b04ae8029df960c68e833408616` |
