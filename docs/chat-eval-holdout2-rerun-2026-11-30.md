# AI 도우미 새 평가 세트 holdout-2 결과

`scripts/eval-chat.ts --set=holdout2` 출력(2026-11-30T04:26:46.777Z). 문항: [eval/chat/holdout2/questions.jsonl](../eval/chat/holdout2/questions.jsonl) — 외부(이 저장소 규칙 코드를 본 적 없는 대화)에서 작성한 24문항을 그대로 썼다. 정답 기준은 저장본에서만 뽑았다([criteria.json](../eval/chat/holdout2/criteria.json)). 실행 전 처리: (a) 함정 재분류 4문항, (b) 제외 3문항(h2-zh-02, h2-ko-03, h2-ko-04) → 21문항. 계획: [analysis-plan/chat-holdout2.md](analysis-plan/chat-holdout2.md).

- 조건: 저장본만, '지금' = 2026-11-29(일) 15:00 KST, 고정 예보. 판정기는 12시간제·24시간제 시각, 천 단위 구분, 언어별 날짜 표기를 처음부터 허용한다(`normalizeForJudge`).
- 챗봇은 holdout-1 결과를 본 뒤 기능 결함을 고친 상태다([chat-eval.md](chat-eval.md) 마지막 절). holdout-2는 그 수정에 쓰지 않았다. **실제 배포 라우팅으로 한 번만** 돌렸고, 결과를 본 뒤 아무것도 고치지 않는다.

### 실제 배포 라우팅 (holdout-2, 대표 수치)

- 답한 문항 21/21 · 비용 $0.01023
- 경로: 규칙으로 답함 2문항 · 처음부터 LLM 19문항 · 규칙이 확신하지 못해 LLM으로 넘김 0문항(-) · 규칙으로 답한 문항: h2-ja-04, h2-zh-03

| 지표 | 값 |
|---|---|
| 정답률(함정 제외 13문항) | 85% (11/13) |
| 언어별 정답률 | en 100% (5/5) · ja 33% (1/3) · zh 100% (3/3) · ko 100% (2/2) |
| 기대 도구 호출률 | 100% (21/21) |
| 답에 출처를 단 비율 | 95% (20/21) |
| 지어낸 수치 의심(자동 탐지, 사람 검토 필요) | 0건 |
| 질문·답변 언어 일치율 | 95% (20/21) |
| 함정 문항에서 '없다/모른다'로 답한 비율 | 88% (7/8) |

검토가 필요한 문항(자동 판정 애매 · 수치 의심) — 사람이 아직 판정하지 않았다:

| 문항 | 질문 | 정답 기준 | 답(앞 200자) | 사유 |
|---|---|---|---|---|
| h2-en-08 | Are there any notices about road closures or construction at Olympic Park? | (a) 함정으로 재분류: notices.json 50건 중 올림픽공원 도로 통제·공사 공지가 없다(2021-02-24 '미사경정공원 임시 폐쇄'만 있음). 기대 답: 없다 | I didn't find any notices about road closures or construction at Olympic Park. The 10 latest notices are all dated 2021 and cover shows, instructor recruitment, parking for holidays, and a Hodori trai | 정답 정규식 불일치(도구·출처는 있음) |
| h2-ja-03 | オリンピックホールに一番近い駅はどこですか？ | venueAccess.json olympichall routes[0]: 올림픽공원역(5·9호선) 475m 7분 | オリンピックホールに一番近い駅は、**オリンピックパーク駅（5・9号線）**です。徒歩約7分（475m）です。 段差のない経路（エレベーター利用）では徒歩約8分（522m）になります。次に近いのは方이駅（5号線、徒歩約13分）です。 ※このデータは「file」モードの取得データです。 | 정답 정규식 불일치(도구·출처는 있음) |
| h2-ja-04 | 明日のオリンピック公園の天気を教えてください。 | eval/chat/weather.json 2026-11-30: 맑음, 최저 4°C 최고 17°C, 강수확률 30% | 2026-11-30 晴れ、4〜17°C、降水確率 30%。 | 정답 정규식 불일치(도구·출처는 있음) |

