# AI 도우미 구어체 점검 세트 — 개발용 점검, 평가 아님

구어체·오타·속어 질문 30개(한 10 · 영 8 · 일 6 · 중 6, [eval/chat/dev-casual/questions.jsonl](../eval/chat/dev-casual/questions.jsonl))를 배포와 같은 라우팅으로 한 번씩 돌린 기록이다. **개발용 점검이며 평가가 아니다** — 문항은 개발 쪽에서 썼고, 정답 판정 없이 기대 도구를 불렀는지만 표시한다. holdout 평가와 별개이며 README 결과 표의 평가 수치에 넣지 않는다.

- 조건: 저장본만, '지금' 2026-11-29(일) 15:00 KST, 맥락(위치·내 공연) 없음. 스크립트 `scripts/chat-dev-casual.ts`.

## 개선 전 (2026-12-01T03:19:29.549Z)

기대 도구를 부른 문항: 29/30

| 문항 | 질문 | 경로 | 부른 도구 | 기대 도구 | 답(앞 160자) |
|---|---|---|---|---|---|
| c-ko-01 | 똥마려 | llm | find_facilities | ✓ | 올림픽공원 안에 화장실 15곳이 등록되어 있어요. 가까운 곳으로는 **88마당**(수영장 방향, 수영경기장 근처), **평화의 광장**(스포츠360플레이 옆), **KSPO DOME**(2-1·2-3 게이트 내부), **까치다리**(북2문 부근)가 있어요. 다만 이 위치 정보는 2021 |
| c-ko-02 | 화장실 어디 | rules | find_facilities | ✓ | 화장실 15곳이 있어요: 실내테니스장 (실내 테니스장 근처), 88마당 (야생화학습장 가는길, 수영장 방향, 수영경기장 근처), 평화의 광장 (스포츠360플레이 옆, career center 뒤), KSPO DOME(올림픽 체조경기장) (2-1 게이트 내부, 2-3게이트 내부), 까치다 |
| c-ko-03 | 주차 몇시에 빼야됨 | rules | get_parking_status | ✗ | 지금 실시간 주차 대수는 받을 수 없어요(동2·남2·북2 합계 기준). 대신 2025년 기록으로 판단하면: 주말·공휴일 15시에는 보통 1,733대(상위 10%인 날 2,667대)가 주차해 있었어요. 세 구역 추정 수용량 3,073대의 약 56%예요(혼잡 42%·만차 55%부터, 추정) |
| c-ko-04 | 공연끝나구 언제나가 | llm | get_parking_status, get_events, predict_exit_wait, predict_exit_wait | ✓ | 어느 공연인지 알려주시면 정확히 안내해 드릴게요. 오늘(11/29) 공연은 KSPO DOME 조용필 콘서트(17:00 시작)와 올림픽홀 다이나믹 듀오 콘서트(17:00 시작) 등이 있어요. - **KSPO DOME(조용필 콘서트, 러닝타임 130분):** 종료 약 10분 뒤에 나서면 차 |
| c-ko-05 | 지금 주차장 꽉찼냐 | rules | get_parking_status | ✓ | 지금 실시간 주차 대수는 받을 수 없어요(동2·남2·북2 합계 기준). 대신 2025년 기록으로 판단하면: 주말·공휴일 15시에는 보통 1,733대(상위 10%인 날 2,667대)가 주차해 있었어요. 세 구역 추정 수용량 3,073대의 약 56%예요(혼잡 42%·만차 55%부터, 추정) |
| c-ko-06 | 물마실데 있음? | llm | find_facilities | ✓ | 올림픽공원 안에 음수대가 있어요. 조각공원 음수대는 코로나19로 사용이 중단돼 있고, 나머지 6곳은 까치다리(북2문 부근), 만남의광장, 몽촌역사관(정문 앞), 청룡교(북2문 앞), 야생화학습장(배드민턴장), 몽촌해자(체육진흥공단 본사 부근)입니다. 다만 이 위치 정보는 2021년 공단 |
| c-ko-07 | 담배 어디서 피움 | rules | find_facilities | ✓ | 흡연구역 3곳이 있어요: KSPO DOME(올림픽 체조경기장) (1-3게이트 앞), 올림픽수영경기장 (1-1게이트 부근), SK핸드볼경기장(올림픽펜싱경기장) (1층 주차장 구역). 2021년 공단 데이터라 현장과 다를 수 있어요. |
| c-ko-08 | 낼 비옴? | llm | get_weather | ✓ | 내일(11/30) 올림픽공원은 비 소식이 없어요. 강수확률은 30%이고 대체로 맑으며, 기온은 4~17°C예요. 다만 이 예보는 저장된 기상 데이터 기준이라 출발 전 한 번 더 확인해 보시는 게 좋아요. |
| c-ko-09 | 지갑 잃어버림 ㅠㅠ | llm | search_lost_items | ✓ | 지갑을 잃어버리셔서 많이 놀라셨겠어요. 최근 접수 기준으로 '카드지갑'(곰말다리 부근, 2026-11-18 습득)이 평화의 광장 안내센터에 보관 중이에요. 평화의 광장 안내센터(02-2180-3564~5)나 만남의 광장 안내센터(02-2180-3566)에 지갑 특징을 알려 주고 확인해  |
| c-ko-10 | 케이스포돔 가는길 계단없는걸로 | llm | get_station_access | ✓ | 케이스포돔(KSPO DOME)까지 계단 없이 가려면 **올림픽공원역(5·9호선)** 엘리베이터 이용이 가장 가까워요. 도보 약 10분(753m)입니다. - 둔촌오륜역(9호선): 엘리베이터 약 16분(1,122m) - 한성백제역(9호선): 엘리베이터 약 20분(1,660m) - 방이역(5 |
| c-en-01 | where toilet | rules | find_facilities | ✓ | 15 화장실 location(s): 실내테니스장 (실내 테니스장 근처), 88마당 (야생화학습장 가는길, 수영장 방향, 수영경기장 근처), 평화의 광장 (스포츠360플레이 옆, career center 뒤), KSPO DOME(올림픽 체조경기장) (2-1 게이트 내부, 2-3게이트 내부 |
| c-en-02 | need a restroom asap | rules | find_facilities | ✓ | 15 화장실 location(s): 실내테니스장 (실내 테니스장 근처), 88마당 (야생화학습장 가는길, 수영장 방향, 수영경기장 근처), 평화의 광장 (스포츠360플레이 옆, career center 뒤), KSPO DOME(올림픽 체조경기장) (2-1 게이트 내부, 2-3게이트 내부 |
| c-en-03 | when shud i leave after the show | llm | get_events, predict_exit_wait | ✓ | If you're at the **KSPO DOME** show (Cho Yong-pil, 17:00 start, about 130 min runtime, so roughly 19:10 end), leave right when it ends. Leaving at the end gives |
| c-en-04 | parking full rn? | rules | get_parking_status | ✓ | The live parking count is not available right now (East2/South2/North2 total). Judging from 2025 records instead: on a weekend/holiday at 15:00 there were usual |
| c-en-05 | any concerts this wknd | llm | get_events | ✓ | Today (Sunday, Nov 29) has two concerts: **Cho Yong-pil & Wide Birth** (조용필 & 위대한탄생) at KSPO DOME at 17:00, and **Dynamic Duo's solo concert "가끔씩 오래 보자"** (some |
| c-en-06 | gonna rain tmrw? | rules | get_weather | ✓ | 2026-11-29: clear, -1–8°C, rain 0%. |
| c-en-07 | lost my phone help | llm | search_lost_items, get_notices | ✓ | I found 56 phone entries in the park's lost-and-found records, but none are currently held at the info centers. Most phones found in the park have been transfer |
| c-en-08 | wheelchair route to kspo dome from subway | llm | get_station_access | ✓ | Step-free routes to KSPO DOME from the subway (fastest first): - **Olympic Park Stn (Lines 5·9):** 10 min, 753 m via elevator - **Dunchon Oryun Stn (Line 9):**  |
| c-ja-01 | トイレどこ | rules | find_facilities | ✓ | 화장실 15か所: 실내테니스장 (실내 테니스장 근처)、88마당 (야생화학습장 가는길, 수영장 방향, 수영경기장 근처)、평화의 광장 (스포츠360플레이 옆, career center 뒤)、KSPO DOME(올림픽 체조경기장) (2-1 게이트 내부, 2-3게이트 내부)、까치다리 (북2문 부 |
| c-ja-02 | 駐車場いまいっぱい？ | rules | get_parking_status | ✓ | 現在、リアルタイムの駐車台数は取得できません(東2・南2・北2の合計)。 代わりに2025年の記録で判断すると: 週末・祝日 15時はふだん 1,733台(上位10%の日 2,667台)が駐車していました。3区域の推定収容台数 3,073台の約56%です(混雑 42%・満車 55%から、推定) → この時間帯のふだんの |
| c-ja-03 | ライブ終わったらいつ出ればいい？ | llm | get_parking_status, get_events, predict_exit_wait, predict_exit_wait | ✓ | 本日（11/29）17時開始の公演は **조용필 & 위대한탄생コンサート（KSPO DOME）** と **다이나믹 듀오コンサート（올림픽홀）** の2つです。どちらの会場かを教えていただければ、より正確にご案内します。 - **KSPO DOME（調整後の目安）**: 終演後すぐ出ると、出口到着までの待ち中央値は |
| c-ja-04 | あした雨ふる？ | rules | get_weather | ✓ | 2026-11-29 晴れ、-1〜8°C、降水確率 0%。 |
| c-ja-05 | 財布おとした | llm | search_lost_items | ✓ | 財布の遺失物は公園内で100件登録されています。まず、落とした場所に近い案内センターに問い合わせてください。平和の広場 案内センター(02-2180-3564~5)と出会いの広場 案内センター(02-2180-3566)です。すでに移管された物は、韓国警察の拾得物サイト(minwon24.police.go.kr、メニ |
| c-ja-06 | 自販機ある？ | rules | find_facilities | ✓ | 자판기 22か所: 올림픽홀(뮤즈라이브) (ticket box 근처)、장미광장 (광장 근처)、우리금융아트홀(올림픽역도경기장) (아트홀 근처)、88마당 (놀이시설 앞, 체조경기장2-2게이트 방향)、SK핸드볼경기장(올림픽펜싱경기장) (2-3게이트 앞)、소마미술관 (도보산책로 근처)、평화의 광 |
| c-zh-01 | 厕所在哪 | rules | find_facilities | ✓ | 화장실 共 15 处: 실내테니스장 (실내 테니스장 근처)，88마당 (야생화학습장 가는길, 수영장 방향, 수영경기장 근처)，평화의 광장 (스포츠360플레이 옆, career center 뒤)，KSPO DOME(올림픽 체조경기장) (2-1 게이트 내부, 2-3게이트 내부)，까치다리 (북2문 |
| c-zh-02 | 停车场现在满了吗 | rules | get_parking_status | ✓ | 目前无法获取实时停车数量(东2·南2·北2合计)。 改用2025年记录判断: 周末·节假日 15点通常停有 1,733辆(前10%的日子 2,667辆)，约为三个区域估算容量 3,073辆的56%(42%起为拥挤，55%起为满车，估算值) → 这个时段平时的判断: 接近满车。有演出的日子单日最高值的中位数为 1,838 |
| c-zh-03 | 演唱会结束啥时候走 | llm | get_parking_status, get_events, predict_exit_wait, predict_exit_wait | ✓ | 如果您指的是今天 KSPO DOME 的调容俊 & 威大诞生演唱会（17:00 开演，约 130 分钟，预计 19:10 左右结束），建议**演出结束后立即离场**。 - **结束时离场**：预计出口等待约 18 分钟（p90 约 24 分钟）。 - **结束 30 分钟后离场**：预计等待约 22 分钟（p90 约  |
| c-zh-04 | 明天下雨不 | rules | get_weather | ✓ | 2026-11-30 晴，4~17°C，降水概率 30%。 |
| c-zh-05 | 手机丢了咋办 | llm | search_lost_items | ✓ | 请尽快联系公园内的服务中心，查询是否有人捡到您的手机： - **和平广场服务中心**：02-2180-3564~5 - **相逢广场服务中心**：02-2180-3566 已移交警察局的物品，可在韩国警察民原24网站（minwon24.police.go.kr，韩文名“경찰민원24”，菜单“습득물 검색”）查询。演出场 |
| c-zh-06 | 这周末有啥演出 | llm | get_events | ✓ | 这个周末（11月28日至29日）奥林匹克公园共有4场演出，按下一场时间排列： 1. **《백 번째 리뷰》**（百次评论，话剧）：Muse Live（Olympic Hall内），今天 15:00，全席50,000韩元。 2. **《2026 다이나믹 듀오 단독 콘서트 "가끔씩 오래 보자" - 서울》**（Dyn |
