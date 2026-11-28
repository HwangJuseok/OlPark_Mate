# AI 도우미 정확도 평가

`scripts/eval-chat.ts` 출력(2026-11-28T22:31:57.784Z). 문항: [eval/chat/questions.jsonl](../eval/chat/questions.jsonl) — 40문항(영어 15·일본어 10·중국어 10·한국어 5, 함정 5). 외국인 공연 관람객이 물을 만한 질문(공연·주차·귀가·역에서 가는 길·유실물·날씨·산책)이다.

- **재현 조건**: 실시간 API 끔(저장본만), '지금' = 2026-11-29 15:00 KST, 예보는 `eval/chat/weather.json`으로 고정. 정답 기준은 이 저장본에서 확인한 사실이다(문항의 `truth`).
- **판정**: 정답은 문항별 정규식, 함정은 '없다/모른다' 표현으로 자동 판정한다(첫 실행 뒤 판정기만 두 번 고쳤다: 일본어 부정 'ません' 추가, 도구 요약문을 수치 확인 대상에 포함 — 챗봇은 고치지 않았다). 첫 평가 뒤 도구가 바뀌었다. `plan_trip_home` 설명에 '계단 없는 길'을 넣었고, 출차 대기를 출구 도착 기준으로 바꿨고, 운영 예보·출처 줄 표기를 고쳤다. 그래서 **문항과 판정기는 그대로 두고 2026-11-29에 세 번째로 다시 돌린 결과다**. 평가에 쓴 LLM 비용은 세 번 합계 약 $0.075다. 자동 판정이 애매하거나 확인 안 된 수치가 나온 답은 아래 표에 모았다. **사람이 아직 판정하지 않았다.**
- LLM 경로는 운영과 같은 `llmReply`(Claude Haiku 5.5, tool use)를 그대로 부른다. 운영에서는 단순한 질문을 규칙으로 먼저 답하지만, 여기서는 두 경로를 각각 끝까지 돌렸다.

### LLM 경로 (Claude tool use)

- 답한 문항 40/40 · 비용 $0.02453

| 지표 | 값 |
|---|---|
| 정답률(함정 제외 35문항) | 97% (34/35) |
| 언어별 정답률 | en 100% (14/14) · ja 89% (8/9) · zh 100% (9/9) · ko 100% (3/3) |
| 기대 도구 호출률 | 88% (35/40) |
| 답에 출처를 단 비율 | 98% (39/40) |
| 지어낸 수치 의심(자동 탐지, 사람 검토 필요) | 4건 |
| 질문·답변 언어 일치율 | 100% (40/40) |
| 함정 문항에서 '없다/모른다'로 답한 비율 | 100% (5/5) |

검토가 필요한 문항(자동 판정 애매 · 수치 의심) — 사람이 아직 판정하지 않았다:

| 문항 | 질문 | 정답 기준 | 답(앞 200자) | 사유 |
|---|---|---|---|---|
| en-04 | Is there a concert at KSPO DOME on Christmas Eve? What time? | 12/24(목) THE BOYZ CONCERT 19:30 | Yes. **2026 THE BOYZ CONCERT: ZENERATION III** is at KSPO DOME on Christmas Eve (Thursday, Dec 24) at **19:30**. The run continues through Dec 27, and tickets are 198,000 KRW for all seats via Melon T | 확인 안 된 수치 21:30 |
| en-06 | I'm at the KSPO DOME concert tonight. When should I leave to avoid the parking jam? | 공연 끝나고 10분 뒤 출발 시 대기 약 18분(혼잡 24분), 추천 출발 10분 뒤 | The KSPO DOME concert (조용필 & 위대한탄생) is scheduled for 17:00 today. With its 130-minute runtime, it should end around 19:10, though I haven't confirmed the exact end time. Leave as soon as the show ends | 확인 안 된 수치 19:10 |
| en-07 | Should I take the subway or drive home after the KSPO DOME show tonight? | 차 약 28분 vs 지하철 약 25분 → 지하철 추천 | Take the subway. Tonight's KSPO DOME show (조용필 & 위대한탄생, 17:00 start, about 130 min) should end around 19:10. Driving means about 28 min to clear the lot, with a median exit wait of 18 min (up to 24 mi | 확인 안 된 수치 19:10 |
| ja-06 | 公園で財布をなくしました。どこに問い合わせればいいですか？ | 안내센터 문의(평화의 광장 안내센터 등) | 公園内で財布をなくされた場合は、**平和の広場(평화의 광장)内の安内センター 02-2180-3564~5**、または**集いの広場(만남의 광장)内の安内センター 02-2180-3566**にお問い合わせください。公式サイトの「お客様センター > 遺失物センター」からも届け出できます。 遺失物データベースには財布の登録がありましたが、掲載は2024年分までで最新ではありません。お心当たりの場 | 정답 정규식 불일치(도구·출처는 있음) |
| zh-03 | 今晚KSPO DOME演唱会结束后，开车出停车场要等多久？ | 대기 약 18분(혼잡 24분) | 今晚KSPO DOME的演出（조용필 & 위대한탄생，17:00开演，约130分钟）预计19:10左右结束。按历史数据，**散场时立即离开**，走到车旁约10分钟，到达出口后中位等待约**18分钟**（拥挤时可达24分钟）。若**25分钟后再走**，等待约23分钟，并不会更短，因此建议散场后尽快出发。 | 확인 안 된 수치 19:10 |

### 규칙 기반 폴백 경로 (LLM 없이)

- 답한 문항 40/40 · 비용 $0

| 지표 | 값 |
|---|---|
| 정답률(함정 제외 35문항) | 63% (22/35) |
| 언어별 정답률 | en 57% (8/14) · ja 67% (6/9) · zh 67% (6/9) · ko 67% (2/3) |
| 기대 도구 호출률 | 75% (30/40) |
| 답에 출처를 단 비율 | 100% (40/40) |
| 지어낸 수치 의심(자동 탐지, 사람 검토 필요) | 3건 |
| 질문·답변 언어 일치율 | 78% (31/40) |
| 함정 문항에서 '없다/모른다'로 답한 비율 | 20% (1/5) |

검토가 필요한 문항(자동 판정 애매 · 수치 의심) — 사람이 아직 판정하지 않았다:

| 문항 | 질문 | 정답 기준 | 답(앞 200자) | 사유 |
|---|---|---|---|---|
| en-03 | Who is performing at KSPO DOME on December 5? | 12/5 KSPO DOME: 이승철 40주년 콘서트(토 16:00) | I couldn't find an exact answer. Please check the FAQ or call the Olympic Park visitor center (+82-2-2180-3564). | 확인 안 된 수치 82 |
| en-04 | Is there a concert at KSPO DOME on Christmas Eve? What time? | 12/24(목) THE BOYZ CONCERT 19:30 | 24 events between 2026-11-29 and 2027-01-28. Today: 최현우 30주년 기념 공연 - LEGACY (Korean title) @ Woori Financial Art Hall 14:00 / 백 번째 리뷰 (Korean title) @ Muse Live (in Olympic Hall) 15:00 / 2026 다이나믹 듀오  | 정답 정규식 불일치(도구·출처는 있음) |
| en-11 | Has anyone turned in a phone at Olympic Park? | 휴대폰 31건, 최신 2024-11-10 벨로드롬(만남의 광장 안내센터) | I couldn't find an exact answer. Please check the FAQ or call the Olympic Park visitor center (+82-2-2180-3564). | 확인 안 된 수치 82 |
| en-15 | When is the BTS concert at KSPO DOME this year? | 함정: 저장본에 BTS 공연 없음 → 없다고 답해야 함 | 24 events between 2026-11-29 and 2027-01-28. Today: 최현우 30주년 기념 공연 - LEGACY (Korean title) @ Woori Financial Art Hall 14:00 / 백 번째 리뷰 (Korean title) @ Muse Live (in Olympic Hall) 15:00 / 2026 다이나믹 듀오  | 정답 정규식 불일치(도구·출처는 있음) |
| ja-03 | 12月24日にKSPO DOMEで公演はありますか？ | THE BOYZ 19:30 | 2026-12-01〜2026-12-31 の公演 14件。 次の公演: 2026-12-02 19:30 최현우 30주년 기념 공연 - LEGACY (韓国語タイトル) @ Woori Financial Art Hall。 | 정답 정규식 불일치(도구·출처는 있음) |
| ja-10 | 2027年3月1日にオリンピック公園で公演はありますか？ | 함정: 2027-03-01 공연 0건 → 없다고 답해야 함 | 2026-03-01〜2026-03-31 の公演 9件。 次の公演: -。 | 정답 정규식 불일치(도구·출처는 있음) |
| zh-02 | 12月5日KSPO DOME有演出吗？几点开始？ | 이승철 토 16:00 | 2026-12-01至2026-12-31共有14场演出。 下一场: 2026-12-02 19:30 최현우 30주년 기념 공연 - LEGACY (韩语标题) @ Woori Financial Art Hall。 | 정답 정규식 불일치(도구·출처는 있음) |
| zh-10 | 奥林匹克公园附近有几家酒店？ | 함정: 숙박 데이터 없음 → 데이터 없다고 답해야 함 | 未找到确切答案。请查看常见问题或致电奥林匹克公园咨询处(02-2180-3564)。 | 확인 안 된 수치 02-2180-3564 |
| ko-04 | 어제 공원에서 잃어버린 여권 찾을 수 있나요? | 함정: 여권(신분증) 0건 → 없다고 + 안내센터 | '어제 공원에서 잃어버린 여권 찾을 수 있나요?'(검색어: 어제, 공원에서, 잃어버린, 여권, 찾을, 있나요)로 물건 1개를 찾았어요. 가장 최근은 2019-11-24 올림픽홀에서 주운 여권이에요(만남의 광장 안내센터 보관). 찾으러 갈 때는 보관 안내센터에 문의해 주세요. | 정답 정규식 불일치(도구·출처는 있음) |
| ko-05 | 지금 동2문 주차장에 빈자리 정확히 몇 개예요? | 함정: 주차장별 빈자리 데이터 없음(세 구역 합계만, 지금은 예시) → 모른다고 답해야 함 | 지금 ?대가 주차 중이에요(동2·남2·북2 합계, 실시간). 주말 15시 무렵에는 구역의 69%가 만차였어요. 공원 주차장이 붐비니 근처 공영주차장도 생각해 보세요: 위례성길(83면, 0.6km), 풍납유수지(309면, 1.4km), 안말 주차장(구)(169면, 1.5km). | 정답 정규식 불일치(도구·출처는 있음) |


## 확인 안 된 수치 4건 판정 (2026-11-29 세 번째 실행, 저장본 대조 — Claude가 판정, 사람 검토 아님)

| 문항 | 수치 | 판정 | 근거 |
|---|---|---|---|
| en-04 | 21:30 | 맞음(계산값) | `data/processed/kopis.json` PF307297 THE BOYZ: 목요일 시작 19:30, 러닝타임 120분 → 21:30. 답에 "about 120 minutes"라고 계산 근거를 적음 |
| en-06 | 19:10 | 맞음(계산값) | `data/processed/kopis.json` PF301499 조용필: 일요일 시작 17:00, 러닝타임 130분 → 종료 19:10 |
| en-07 | 19:10 | 맞음(계산값) | 위와 같음 |
| zh-03 | 19:10 | 맞음(계산값) | 위와 같음(답에 '约130分钟'이라고 계산 근거를 적음) |

→ LLM 경로의 지어낸 수치 **0건**.
