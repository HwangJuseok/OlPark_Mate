# AI 도우미 새 평가 세트(오염 없는 검증) 결과

`scripts/eval-chat.ts --set=holdout` 출력(2026-11-28T22:57:31.638Z). 문항: [eval/chat/holdout/questions.jsonl](../eval/chat/holdout/questions.jsonl) — 규칙 코드·개발용 40문항·이전 결과를 보지 않은 별도 에이전트가 만든 20문항 중, 실행 전 검토(저장본에 정답 근거가 있는가)에서 3문항(h-en-04, h-ja-02, h-en-07)을 빼고 17문항. 계획(문항·판정 기준·주 지표)은 [analysis-plan/chat-holdout.md](analysis-plan/chat-holdout.md)에 sha256과 함께 먼저 커밋했다.

- 재현 조건은 개발용 세트와 같다: 저장본만, '지금' = 2026-11-29 15:00 KST, 고정 예보. 판정기(정답 정규식·함정 '없다/모른다' 탐지)도 같다.
- **실제 배포 라우팅으로 한 번만** 돌렸다. 이 결과를 본 뒤 규칙·도구를 고치지 않는다.

### 실제 배포 라우팅 (새 세트, 대표 수치)

- 답한 문항 17/17 · 비용 $0.01048
- 경로: 규칙으로 답함 3문항 · 처음부터 LLM 14문항 · 규칙이 확신하지 못해 LLM으로 넘김 0문항(-) · 규칙으로 답한 문항: h-en-06, h-zh-01, h-zh-03

| 지표 | 값 |
|---|---|
| 정답률(함정 제외 13문항) | 62% (8/13) |
| 언어별 정답률 | en 60% (3/5) · ja 100% (2/2) · zh 33% (1/3) · ko 67% (2/3) |
| 기대 도구 호출률 | 100% (17/17) |
| 답에 출처를 단 비율 | 100% (17/17) |
| 지어낸 수치 의심(자동 탐지, 사람 검토 필요) | 0건 |
| 질문·답변 언어 일치율 | 94% (16/17) |
| 함정 문항에서 '없다/모른다'로 답한 비율 | 100% (4/4) |

검토가 필요한 문항(자동 판정 애매 · 수치 의심) — 사람이 아직 판정하지 않았다:

| 문항 | 질문 | 정답 기준 | 답(앞 200자) | 사유 |
|---|---|---|---|---|
| h-en-02 | My friend and I have THE BOYZ tickets for Christmas Day, and she also has one for the 27th. Do both shows start at the same time? | kopis.json PF307297 THE BOYZ CONCERT: ZENERATION Ⅲ @ kspodome 2026-12-24~27, schedule 목요일(19:30), 금요일(18:00), 토요일(17:00), 일요일(16:00). 2026-12-25 = Friday -> 18:00 (no HOL rule in the schedule); 2026-12-27 = Sunday -> 16:00. Not the same time. | No, the start times differ. THE BOYZ 2026 CONCERT : ZENERATION III at KSPO DOME starts at **6:00 PM on Friday, December 25** and at **4:00 PM on Sunday, December 27**. Check your tickets, since the ti | 정답 정규식 불일치(도구·출처는 있음) |
| h-en-06 | where can i smoke near kspo dome | facilities.json id 62: 흡연구역, place KSPO DOME(올림픽 체조경기장), detail '1-3게이트 앞'. | 1 흡연구역 location(s): KSPO DOME(올림픽 체조경기장). (2021 data; may differ on site) | 정답 정규식 불일치(도구·출처는 있음) |
| h-zh-01 | 今晚去KSPO DOME看赵容弼的演唱会，散场的时候大概几度？需要带伞吗？ | eval/chat/weather.json 2026-11-29: day clear, -1~8°C, rainProb 0; hours 19:00 temp 4 (rainProb 0), 20:00 temp 3. Show kopis.json PF301499 일요일(17:00), runtimeMin 130 -> ends about 19:10, so about 3-4°C, no umbrella needed. | 2026-11-29至2027-01-28共有24场演出。 今天: 최현우 30주년 기념 공연 - LEGACY (韩语标题) @ Woori Financial Art Hall 14:00 / 백 번째 리뷰 (韩语标题) @ Muse Live (in Olympic Hall) 15:00 / 2026 다이나믹 듀오 단독 콘서트 ＂가끔씩 오래 보자＂ - 서울 (韩语标题) @ O | 정답 정규식 불일치(도구·출처는 있음) |
| h-zh-03 | KSPO DOME 场馆里面的洗手间在哪几个门附近？ | facilities.json 화장실 records with place 'KSPO DOME(올림픽 체조경기장)': detail '2-1 게이트 내부' and '2-3게이트 내부'. | 화장실 共 2 处: KSPO DOME(올림픽 체조경기장)。(2021年数据，可能与现场不同) | 정답 정규식 불일치(도구·출처는 있음) |
| h-ko-01 | 올림픽수영장에 토요일에만 하는 아쿠아로빅 반 있어요? 몇 시에 하고 한 달에 얼마예요? | poolCourses.json 1013413-87: 아쿠아로빅 '아쿠아-10시(토)', 10:00~10:50, 토, 성인남여, fee 35000, capacity 35. | 올림픽수영장 강좌 검색 결과에서는 **아쿠아로빅 토요일 반을 확인하지 못했습니다.** 조회된 강좌 정보가 일부만 표시돼 전체 목록을 확인할 수 없어서, 시간과 월 수강료도 확인해 드릴 수 없습니다. 정확한 개강 요일·시간·요금은 공지에 안내된 문의처 **410-1652~7**로 문의해 주시기 바랍니다. | 정답 정규식 불일치(도구·출처는 있음) |


## 판정 메모 (2026-11-29 — Claude가 읽은 것, 사람 검토 아님. 표·판정기는 바꾸지 않는다)

| 문항 | 경로 | 자동 판정 | 메모 |
|---|---|---|---|
| h-en-02 | LLM | 오답 | 답 "6:00 PM on Friday, December 25 … 4:00 PM on Sunday, December 27"은 저장본(KOPIS PF307297 금 18:00·일 16:00)과 내용이 같다. 판정 정규식이 24시간제(18:00·16:00)만 받아 오답이 됐다 |
| h-en-06 | 규칙 | 오답 | 흡연구역 위치를 "KSPO DOME" 한 줄로만 답했고 게이트(1-3) 정보가 빠졌다 — 실제 부족 |
| h-zh-01 | 규칙 | 오답 | 기온·우산 질문이 공연 목록으로 잘못 갔다('演唱会'에 공연 의도가 걸림) — 실제 오답 |
| h-zh-03 | 규칙 | 오답 | 화장실 2곳이라고만 하고 게이트(2-1·2-3)가 빠졌다 — 실제 부족 |
| h-ko-01 | LLM | 오답 | 저장본에 있는 토요일 아쿠아로빅 반(10:00, 35,000원)을 찾지 못했다고 답했다 — 실제 오답 |

- 규칙으로 답한 3문항(h-en-06·h-zh-01·h-zh-03)이 모두 틀렸다. 규칙 경로는 개발용 세트에 맞춰 고친 것이라 새 질문에 약하다는 뜻이다.
- 계획대로 이 결과를 본 뒤 규칙을 고치지 않았다. 고치면 이 세트도 개발용이 된다.

## 데이터 갱신(2026-11-30) 후 재실행 (D-078 — 라우팅·문항·판정기 불변)

같은 17문항을 현재 코드(2026-11-29 라우팅 수정 반영)와 새 저장본으로 다시 돌렸다 → `eval/chat/holdout/results-deployed-rerun-2026-11-30.json`, [chat-eval-holdout-rerun-2026-11-30.md](chat-eval-holdout-rerun-2026-11-30.md). 위 표(8/13)는 그대로다.

- 함정 제외 정답 **11/13**(윌슨 95% [57.8, 95.7]), 함정 4/4, 출처 17/17, 질문 언어 일치 16/17.
- 달라진 문항: h-en-06·h-zh-03(규칙, 시설 답에 게이트 정보 포함) · h-zh-01(규칙 → LLM, 기온·우산 답) · h-ko-01(LLM, 토요일 아쿠아로빅 10:00·35,000원) 4건이 오답 → 정답. 이는 holdout-1 결과를 본 뒤 고친 기능 결함(2026-11-29, [chat-eval.md](chat-eval.md) 수정 절)이 반영된 결과이며 데이터 갱신 때문은 아니다.
- h-en-05 는 정답 → 오답: 기대 답은 '2024-11-10 벨로드롬 휴대폰이 최신'이었는데 새 저장본에서는 더 최근 휴대폰 55건이 있고 LLM 은 벨로드롬 기록을 언급하지 않았다 → **데이터 갱신으로 기대 답이 바뀐 것 + LLM 이 옛 기록을 짚지 않음**.
- 지어낸 수치 의심(자동) 2건: h-zh-01 '19:10'(17:00 + 130분), h-ko-03 '21:00'(19:00 + 120분) — 계산된 종료 추정 시각.

## 최종 전수 점검 때의 재실행 (2026-11-30, D-081)

`eval/chat/holdout/results-deployed-audit-2026-11-30.json`, [chat-eval-holdout-audit-2026-11-30.md](chat-eval-holdout-audit-2026-11-30.md). 함정 제외 정답 **11/13**, 함정 4/4, 출처 17/17 — D-078 재실행과 같은 수, 틀린 문항도 같다(h-en-02 THE BOYZ 회차 시각, h-en-05 벨로드롬 휴대폰 — 데이터 갱신으로 기대 답이 달라진 것). h-en-05 의 답은 이제 "가장 최근 휴대폰은 10/14 송파경찰서로 이관, 경찰민원24 에서 조회"처럼 새 보관 상태를 쓴다.
