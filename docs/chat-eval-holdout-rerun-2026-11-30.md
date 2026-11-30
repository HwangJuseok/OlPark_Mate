# AI 도우미 새 평가 세트(오염 없는 검증) 결과

`scripts/eval-chat.ts --set=holdout` 출력(2026-11-30T04:25:49.001Z). 문항: [eval/chat/holdout/questions.jsonl](../eval/chat/holdout/questions.jsonl) — 규칙 코드·개발용 40문항·이전 결과를 보지 않은 별도 에이전트가 만든 20문항 중, 실행 전 검토(저장본에 정답 근거가 있는가)에서 3문항(h-en-04, h-ja-02, h-en-07)을 빼고 17문항. 계획(문항·판정 기준·주 지표)은 [analysis-plan/chat-holdout.md](analysis-plan/chat-holdout.md)에 sha256과 함께 먼저 커밋했다.

- 재현 조건은 개발용 세트와 같다: 저장본만, '지금' = 2026-11-29 15:00 KST, 고정 예보. 판정기(정답 정규식·함정 '없다/모른다' 탐지)도 같다.
- **실제 배포 라우팅으로 한 번만** 돌렸다. 이 결과를 본 뒤 규칙·도구를 고치지 않는다.

### 실제 배포 라우팅 (새 세트, 대표 수치)

- 답한 문항 17/17 · 비용 $0.01193
- 경로: 규칙으로 답함 2문항 · 처음부터 LLM 15문항 · 규칙이 확신하지 못해 LLM으로 넘김 0문항(-) · 규칙으로 답한 문항: h-en-06, h-zh-03

| 지표 | 값 |
|---|---|
| 정답률(함정 제외 13문항) | 85% (11/13) |
| 언어별 정답률 | en 60% (3/5) · ja 100% (2/2) · zh 100% (3/3) · ko 100% (3/3) |
| 기대 도구 호출률 | 100% (17/17) |
| 답에 출처를 단 비율 | 100% (17/17) |
| 지어낸 수치 의심(자동 탐지, 사람 검토 필요) | 2건 |
| 질문·답변 언어 일치율 | 94% (16/17) |
| 함정 문항에서 '없다/모른다'로 답한 비율 | 100% (4/4) |

검토가 필요한 문항(자동 판정 애매 · 수치 의심) — 사람이 아직 판정하지 않았다:

| 문항 | 질문 | 정답 기준 | 답(앞 200자) | 사유 |
|---|---|---|---|---|
| h-en-02 | My friend and I have THE BOYZ tickets for Christmas Day, and she also has one for the 27th. Do both shows start at the same time? | kopis.json PF307297 THE BOYZ CONCERT: ZENERATION Ⅲ @ kspodome 2026-12-24~27, schedule 목요일(19:30), 금요일(18:00), 토요일(17:00), 일요일(16:00). 2026-12-25 = Friday -> 18:00 (no HOL rule in the schedule); 2026-12-27 = Sunday -> 16:00. Not the same time. | No, the times differ. THE BOYZ's *ZENERATION III* at KSPO DOME starts at **6:00 PM on Friday, Dec 25** and at **4:00 PM on Sunday, Dec 27**. I'm assuming "the 27th" means Dec 27. Nov 27 is already pas | 정답 정규식 불일치(도구·출처는 있음) |
| h-en-05 | I think I dropped my phone somewhere near the velodrome. Has anyone handed in a phone? | lostItems.json lost-1 (posted 2024-11-12, 만남의 광장 안내센터): 2024/11/10 휴대폰 1 @ 벨로드롬. This is the newest record in the saved data (data ends Nov 2024; lost-0 says items up to 2024-11-10 were moved to the police on 12-03). FAQ 18987 gives info centres 02-2180-3564~5 (평화의 광장) / 02-2180-3566 (만남의 광장). | Yes, the lost-and-found list has 55 phone entries, but none I can see is tagged near the velodrome. The most recent ones were found at the Meetingplace (만남의 광장) and Peace Plaza (평화의 광장) info centers,  | 정답 정규식 불일치(도구·출처는 있음) |
| h-zh-01 | 今晚去KSPO DOME看赵容弼的演唱会，散场的时候大概几度？需要带伞吗？ | eval/chat/weather.json 2026-11-29: day clear, -1~8°C, rainProb 0; hours 19:00 temp 4 (rainProb 0), 20:00 temp 3. Show kopis.json PF301499 일요일(17:00), runtimeMin 130 -> ends about 19:10, so about 3-4°C, no umbrella needed. | 今晚 KSPO DOME 的演出是**조용필 & 위대한탄생 콘서트**（赵容弼 不在公园的演出名单上，请确认您的票是否为此场次）。该场次今天 17:00 开演，约 130 分钟，预计 19:10 左右散场。 散场时气温约 **3–4°C**，天气晴朗，降水概率 0%，**不需要带伞**，但夜间较冷，建议带件外套。 | 확인 안 된 수치 19:10 |
| h-ko-03 | 이번 주 금요일 이승철 40주년 콘서트 몇 시에 시작해요? 끝나면 몇 시쯤일지도 궁금해요. | kopis.json PF297746 이승철 40주년 콘서트 @ kspodome 2026-12-04~06, schedule 금요일(19:00), 토요일 ~ 일요일(16:00), runtimeMin 120. 2026-12-04 = Friday -> 19:00 start, ends about 21:00. | 이번 주 금요일(12월 4일) **이승철 40주년 콘서트는 저녁 7시(19:00)에 KSPO DOME에서 시작**해요. 공연 시간이 약 120분이라 **9시 전후(약 21:00)에 끝날 것으로 보여요.** 끝나고 바로 나서면 차까지 걸어간 뒤 출구에 닿는 데 보통 **약 22분**, 혼잡하면 **약 33분**을 기다리게 될 것으로 예상돼요. 25분 뒤에 나 | 확인 안 된 수치 21:00 |

