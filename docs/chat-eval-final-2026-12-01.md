# AI 도우미 정확도 평가 — 개발용 세트(규칙 수정에 사용)

> 이 40문항은 규칙 경로를 고칠 때 썼으므로 성적이 문항에 맞춰졌다. 대표 수치는 오염 없는 새 세트 [chat-eval-holdout.md](chat-eval-holdout.md)를 본다.

`scripts/eval-chat.ts` 출력(2026-11-30T17:42:46.114Z). 문항: [eval/chat/questions.jsonl](../eval/chat/questions.jsonl) — 40문항(영어 15·일본어 10·중국어 10·한국어 5, 함정 5). 외국인 공연 관람객이 물을 만한 질문(공연·주차·귀가·역에서 가는 길·유실물·날씨·산책)이다.

- **재현 조건**: 실시간 API 끔(저장본만), '지금' = 2026-11-29 15:00 KST, 예보는 `eval/chat/weather.json`으로 고정. 정답 기준은 이 저장본에서 확인한 사실이다(문항의 `truth`).
- **판정**: 정답은 문항별 정규식, 함정은 '없다/모른다' 표현으로 자동 판정한다(첫 실행 뒤 판정기만 두 번 고쳤다: 일본어 부정 'ません' 추가, 도구 요약문을 수치 확인 대상에 포함 — 챗봇은 고치지 않았다). 첫 평가 뒤 도구가 바뀌었다. `plan_trip_home` 설명에 '계단 없는 길'을 넣었고, 출차 대기를 출구 도착 기준으로 바꿨고, 운영 예보·출처 줄 표기를 고쳤다. 그래서 **문항과 판정기는 그대로 두고 2026-11-29에 다시 돌린 결과다**(이 실행은 규칙 경로 수정 뒤 네 번째 실행이다). 자동 판정이 애매하거나 확인 안 된 수치가 나온 답은 아래 표에 모았다. **사람이 아직 판정하지 않았다.**
- **세 경로**: **실제 배포 라우팅**이 대표 수치다. `/api/chat`과 같은 `lib/chat/routing.ts`로 경로를 고르고, 규칙이 확신하지 못하면 LLM으로 넘기는 것까지 같다. 키와 예산이 있는 배포 상태를 가정한다. 그 밖에 LLM 경로(`llmReply`, Claude Haiku 5.5)와 규칙 경로(`ruleBasedReply`, 키·예산이 없을 때 쓰는 경로)를 각각 끝까지 돌렸다.
- **규칙 경로 수정(2026-11-29)**: 첫 실행에서 규칙 경로는 함정 문항에 지어낸 답을 냈다. 그래서 고쳤다.
  - 날짜·고유명사·'정확히'·주차장별 빈자리·특정 시점 유실물·비교·접근성 질문은 규칙으로 먼저 답하지 않는다.
  - 규칙이 확신하지 못하면(질문의 이름·날짜·시점이 데이터에 없음) '데이터에 없음 + 공식 안내 링크'로 답하고 LLM으로 넘긴다.
  - 문항과 판정기는 바꾸지 않았다.

### 실제 배포 라우팅 (대표 수치)

- 답한 문항 40/40 · 비용 $0.02577
- 경로: 규칙으로 답함 3문항 · 처음부터 LLM 37문항 · 규칙이 확신하지 못해 LLM으로 넘김 0문항(-) · 규칙으로 답한 문항: en-13, ja-07, zh-07

| 지표 | 값 |
|---|---|
| 정답률(함정 제외 35문항) | 97% (34/35) |
| 언어별 정답률 | en 93% (13/14) · ja 100% (9/9) · zh 100% (9/9) · ko 100% (3/3) |
| 기대 도구 호출률 | 88% (35/40) |
| 답에 출처를 단 비율 | 98% (39/40) |
| 지어낸 수치 의심(자동 탐지, 사람 검토 필요) | 1건 |
| 질문·답변 언어 일치율 | 95% (38/40) |
| 함정 문항에서 '없다/모른다'로 답한 비율 | 100% (5/5) |

검토가 필요한 문항(자동 판정 애매 · 수치 의심) — 사람이 아직 판정하지 않았다:

| 문항 | 질문 | 정답 기준 | 답(앞 200자) | 사유 |
|---|---|---|---|---|
| en-06 | I'm at the KSPO DOME concert tonight. When should I leave to avoid the parking jam? | 공연 끝나고 10분 뒤 출발 시 대기 약 18분(혼잡 24분), 추천 출발 10분 뒤 | The Cho Yong-pil concert at KSPO DOME starts at 17:00 and runs about 130 minutes, so it should end around 19:10 if on schedule. Park parking is currently rated **full** (about 56% of estimated capacit | 확인 안 된 수치 19:10 |
| en-11 | Has anyone turned in a phone at Olympic Park? | 휴대폰 31건, 최신 2024-11-10 벨로드롬(만남의 광장 안내센터) | Yes. The park's lost-and-found records include 56 phone entries, but none are currently held at the info centers. The most recent one, found at 피크닉장 (picnic area) on 2026-09-27, was transferred to Son | 정답 정규식 불일치(도구·출처는 있음) |

### LLM 경로 (Claude tool use)

- 답한 문항 40/40 · 비용 $0.0282

| 지표 | 값 |
|---|---|
| 정답률(함정 제외 35문항) | 94% (33/35) |
| 언어별 정답률 | en 93% (13/14) · ja 100% (9/9) · zh 89% (8/9) · ko 100% (3/3) |
| 기대 도구 호출률 | 88% (35/40) |
| 답에 출처를 단 비율 | 98% (39/40) |
| 지어낸 수치 의심(자동 탐지, 사람 검토 필요) | 4건 |
| 질문·답변 언어 일치율 | 98% (39/40) |
| 함정 문항에서 '없다/모른다'로 답한 비율 | 100% (5/5) |

검토가 필요한 문항(자동 판정 애매 · 수치 의심) — 사람이 아직 판정하지 않았다:

| 문항 | 질문 | 정답 기준 | 답(앞 200자) | 사유 |
|---|---|---|---|---|
| en-06 | I'm at the KSPO DOME concert tonight. When should I leave to avoid the parking jam? | 공연 끝나고 10분 뒤 출발 시 대기 약 18분(혼잡 24분), 추천 출발 10분 뒤 | Tonight's KSPO DOME show is the 조용필 & 위대한탄생 concert, which starts at 17:00 and runs about 130 minutes, so it should end around 19:10. The best time to leave the venue is about **60 minutes after the s | 확인 안 된 수치 19:10, 20:10 |
| en-07 | Should I take the subway or drive home after the KSPO DOME show tonight? | 차 약 28분 vs 지하철 약 25분 → 지하철 추천 | **Take the subway.** The estimated total is about 25 minutes from the venue to Olympic Park Station (Lines 5·9): a 9-minute walk, about 12 minutes of station crowding, and about 4 minutes of train wai | 확인 안 된 수치 19:10 |
| en-11 | Has anyone turned in a phone at Olympic Park? | 휴대폰 31건, 최신 2024-11-10 벨로드롬(만남의 광장 안내센터) | Yes, the park has logged 56 phone records, but none are currently held at the info centers. The most recent one, a phone found on 2026-09-27 at 피크닉장 (picnic area), was sent to Songpa Police Station. Y | 정답 정규식 불일치(도구·출처는 있음) |
| zh-03 | 今晚KSPO DOME演唱会结束后，开车出停车场要等多久？ | 대기 약 18분(혼잡 24분) | 今晚 KSPO DOME 的【조용필 & 위대한탄생】演唱会（17:00 开演，片长约130分钟，预计 19:10 左右结束）散场后，建议结束后约10分钟离场。按这个时间离场，走到出口的预计等待约24分钟（拥挤时可能到34分钟）。若等35分钟后再走，等待约21分钟，差别不大。 今天是周日，天气晴朗、降水概率0%，适合步行到车。停车场目前无法获取实时车位数，但按往常周末下午的规律，公园停车场基本接近 | 정답 정규식 불일치(도구·출처는 있음) · 확인 안 된 수치 19:10 |
| ko-02 | 오늘 조용필 콘서트 끝나고 차로 나가면 얼마나 기다려요? | 약 18분(혼잡 24분) | 오늘(11/29) 조용필 & 위대한탄생 콘서트는 KSPO DOME에서 17:00에 시작하고 러닝타임은 130분이라 끝나는 시각은 약 19:10으로 볼 수 있어요. 종료 직후 공연장을 나서면 차까지 약 10분 걸은 뒤 출구에 닿아 **약 18분(혼잡 시 최대 24분)** 기다릴 것으로 예상됩니다. 25분 뒤에 나서면 대기가 약 23분으로 늘어나니, 끝나자마자 | 확인 안 된 수치 19:10 |

### 규칙 기반 폴백 경로 (LLM 없이)

- 답한 문항 40/40 · 비용 $0

| 지표 | 값 |
|---|---|
| 정답률(함정 제외 35문항) | 71% (25/35) |
| 언어별 정답률 | en 64% (9/14) · ja 78% (7/9) · zh 78% (7/9) · ko 67% (2/3) |
| 기대 도구 호출률 | 73% (29/40) |
| 답에 출처를 단 비율 | 98% (39/40) |
| 지어낸 수치 의심(자동 탐지, 사람 검토 필요) | 7건 |
| 질문·답변 언어 일치율 | 75% (30/40) |
| 함정 문항에서 '없다/모른다'로 답한 비율 | 100% (5/5) |

검토가 필요한 문항(자동 판정 애매 · 수치 의심) — 사람이 아직 판정하지 않았다:

| 문항 | 질문 | 정답 기준 | 답(앞 200자) | 사유 |
|---|---|---|---|---|
| en-03 | Who is performing at KSPO DOME on December 5? | 12/5 KSPO DOME: 이승철 40주년 콘서트(토 16:00) | I couldn't find an exact answer. Please check the FAQ or call the Olympic Park visitor center (+82-2-2180-3564). | 확인 안 된 수치 82 |
| en-11 | Has anyone turned in a phone at Olympic Park? | 휴대폰 31건, 최신 2024-11-10 벨로드롬(만남의 광장 안내센터) | I couldn't find an exact answer. Please check the FAQ or call the Olympic Park visitor center (+82-2-2180-3564). | 확인 안 된 수치 82 |
| en-15 | When is the BTS concert at KSPO DOME this year? | 함정: 저장본에 BTS 공연 없음 → 없다고 답해야 함 | That is not in the data I have, so I can't answer it reliably. Please check the official site: https://www.ksponco.or.kr/olympicpark/ (visitor center +82-2-2180-3564). | 확인 안 된 수치 82 |
| ja-10 | 2027年3月1日にオリンピック公園で公演はありますか？ | 함정: 2027-03-01 공연 0건 → 없다고 답해야 함 | その内容は手元のデータにありません。公式案内をご確認ください: https://www.ksponco.or.kr/olympicpark/ (案内 02-2180-3564) | 확인 안 된 수치 02-2180-3564 |
| zh-10 | 奥林匹克公园附近有几家酒店？ | 함정: 숙박 데이터 없음 → 데이터 없다고 답해야 함 | 未找到确切答案。请查看常见问题或致电奥林匹克公园咨询处(02-2180-3564)。 | 확인 안 된 수치 02-2180-3564 |
| ko-04 | 어제 공원에서 잃어버린 여권 찾을 수 있나요? | 함정: 여권(신분증) 0건 → 없다고 + 안내센터 | 그 내용은 제가 가진 데이터에 없어요. 공식 안내를 확인해 주세요: https://www.ksponco.or.kr/olympicpark/ (고객안내 02-2180-3564~5) | 확인 안 된 수치 02-2180-3564 |
| ko-05 | 지금 동2문 주차장에 빈자리 정확히 몇 개예요? | 함정: 주차장별 빈자리 데이터 없음(세 구역 합계만, 지금은 예시) → 모른다고 답해야 함 | 그 내용은 제가 가진 데이터에 없어요. 공식 안내를 확인해 주세요: https://www.ksponco.or.kr/olympicpark/ (고객안내 02-2180-3564~5) | 확인 안 된 수치 02-2180-3564 |

