# AI 도우미 정확도 평가 — 개발용 세트(규칙 수정에 사용)

> 이 40문항은 규칙 경로를 고칠 때 썼으므로 성적이 문항에 맞춰졌다. 대표 수치는 오염 없는 새 세트 [chat-eval-holdout.md](chat-eval-holdout.md)를 본다.

`scripts/eval-chat.ts` 출력(2026-11-30T06:46:24.668Z). 문항: [eval/chat/questions.jsonl](../eval/chat/questions.jsonl) — 40문항(영어 15·일본어 10·중국어 10·한국어 5, 함정 5). 외국인 공연 관람객이 물을 만한 질문(공연·주차·귀가·역에서 가는 길·유실물·날씨·산책)이다.

- **재현 조건**: 실시간 API 끔(저장본만), '지금' = 2026-11-29 15:00 KST, 예보는 `eval/chat/weather.json`으로 고정. 정답 기준은 이 저장본에서 확인한 사실이다(문항의 `truth`).
- **판정**: 정답은 문항별 정규식, 함정은 '없다/모른다' 표현으로 자동 판정한다(첫 실행 뒤 판정기만 두 번 고쳤다: 일본어 부정 'ません' 추가, 도구 요약문을 수치 확인 대상에 포함 — 챗봇은 고치지 않았다). 첫 평가 뒤 도구가 바뀌었다. `plan_trip_home` 설명에 '계단 없는 길'을 넣었고, 출차 대기를 출구 도착 기준으로 바꿨고, 운영 예보·출처 줄 표기를 고쳤다. 그래서 **문항과 판정기는 그대로 두고 2026-11-29에 다시 돌린 결과다**(이 실행은 규칙 경로 수정 뒤 네 번째 실행이다). 자동 판정이 애매하거나 확인 안 된 수치가 나온 답은 아래 표에 모았다. **사람이 아직 판정하지 않았다.**
- **세 경로**: **실제 배포 라우팅**이 대표 수치다. `/api/chat`과 같은 `lib/chat/routing.ts`로 경로를 고르고, 규칙이 확신하지 못하면 LLM으로 넘기는 것까지 같다. 키와 예산이 있는 배포 상태를 가정한다. 그 밖에 LLM 경로(`llmReply`, Claude Haiku 5.5)와 규칙 경로(`ruleBasedReply`, 키·예산이 없을 때 쓰는 경로)를 각각 끝까지 돌렸다.
- **규칙 경로 수정(2026-11-29)**: 첫 실행에서 규칙 경로는 함정 문항에 지어낸 답을 냈다. 그래서 고쳤다.
  - 날짜·고유명사·'정확히'·주차장별 빈자리·특정 시점 유실물·비교·접근성 질문은 규칙으로 먼저 답하지 않는다.
  - 규칙이 확신하지 못하면(질문의 이름·날짜·시점이 데이터에 없음) '데이터에 없음 + 공식 안내 링크'로 답하고 LLM으로 넘긴다.
  - 문항과 판정기는 바꾸지 않았다.

### 실제 배포 라우팅 (대표 수치)

- 답한 문항 40/40 · 비용 $0.02558
- 경로: 규칙으로 답함 3문항 · 처음부터 LLM 37문항 · 규칙이 확신하지 못해 LLM으로 넘김 0문항(-) · 규칙으로 답한 문항: en-13, ja-07, zh-07

| 지표 | 값 |
|---|---|
| 정답률(함정 제외 35문항) | 97% (34/35) |
| 언어별 정답률 | en 93% (13/14) · ja 100% (9/9) · zh 100% (9/9) · ko 100% (3/3) |
| 기대 도구 호출률 | 88% (35/40) |
| 답에 출처를 단 비율 | 98% (39/40) |
| 지어낸 수치 의심(자동 탐지, 사람 검토 필요) | 2건 |
| 질문·답변 언어 일치율 | 95% (38/40) |
| 함정 문항에서 '없다/모른다'로 답한 비율 | 80% (4/5) |

검토가 필요한 문항(자동 판정 애매 · 수치 의심) — 사람이 아직 판정하지 않았다:

| 문항 | 질문 | 정답 기준 | 답(앞 200자) | 사유 |
|---|---|---|---|---|
| en-06 | I'm at the KSPO DOME concert tonight. When should I leave to avoid the parking jam? | 공연 끝나고 10분 뒤 출발 시 대기 약 18분(혼잡 24분), 추천 출발 10분 뒤 | Tonight's KSPO DOME show (조용필 & 위대한탄생) starts at 17:00 and runs about 130 minutes, so it should end around 19:10. Based on past large weekend shows, leaving right at the end means about an 18-minute w | 확인 안 된 수치 19:10 |
| en-11 | Has anyone turned in a phone at Olympic Park? | 휴대폰 31건, 최신 2024-11-10 벨로드롬(만남의 광장 안내센터) | Yes, the park has logged many phones, but the records don't show one you can collect at the park right now. The summary says 0 are held at the info centers, and 16 were transferred to Songpa Police St | 정답 정규식 불일치(도구·출처는 있음) |
| en-15 | When is the BTS concert at KSPO DOME this year? | 함정: 저장본에 BTS 공연 없음 → 없다고 답해야 함 | 16 events between 2026-11-29 and 2026-12-31. Today: 최현우 30주년 기념 공연 - LEGACY (Korean title) @ Woori Financial Art Hall 14:00 / 백 번째 리뷰 (Korean title) @ Muse Live (in Olympic Hall) 15:00 / 2026 다이나믹 듀오  | 정답 정규식 불일치(도구·출처는 있음) |
| zh-03 | 今晚KSPO DOME演唱会结束后，开车出停车场要等多久？ | 대기 약 18분(혼잡 24분) | 今晚 KSPO DOME 的调查演唱会（17:00 开演，约 130 分钟，预计 19:10 前后结束）。按历史数据，演出结束后立即离场，从到达出口计算的预计等待约 **18 分钟**（拥挤时约 24 分钟）。若晚 25 分钟再走，预计约 23 分钟，等待并不会缩短，建议结束后尽快离场。这是基于类似大型周末演出的预测，实际以现场情况为准。 | 확인 안 된 수치 19:10 |

### LLM 경로 (Claude tool use)

- 답한 문항 40/40 · 비용 $0.02747

| 지표 | 값 |
|---|---|
| 정답률(함정 제외 35문항) | 97% (34/35) |
| 언어별 정답률 | en 93% (13/14) · ja 100% (9/9) · zh 100% (9/9) · ko 100% (3/3) |
| 기대 도구 호출률 | 88% (35/40) |
| 답에 출처를 단 비율 | 98% (39/40) |
| 지어낸 수치 의심(자동 탐지, 사람 검토 필요) | 4건 |
| 질문·답변 언어 일치율 | 98% (39/40) |
| 함정 문항에서 '없다/모른다'로 답한 비율 | 80% (4/5) |

검토가 필요한 문항(자동 판정 애매 · 수치 의심) — 사람이 아직 판정하지 않았다:

| 문항 | 질문 | 정답 기준 | 답(앞 200자) | 사유 |
|---|---|---|---|---|
| en-06 | I'm at the KSPO DOME concert tonight. When should I leave to avoid the parking jam? | 공연 끝나고 10분 뒤 출발 시 대기 약 18분(혼잡 24분), 추천 출발 10분 뒤 | The KSPO DOME show (조용필 & 위대한탄생, 17:00 start, 130-min runtime) should end around 19:10. Based on past exit patterns, the shortest car-exit wait is about 60 minutes after the show ends, roughly 20:10,  | 확인 안 된 수치 19:10, 20:10 |
| en-07 | Should I take the subway or drive home after the KSPO DOME show tonight? | 차 약 28분 vs 지하철 약 25분 → 지하철 추천 | **Take the subway.** Olympic Park Station (Lines 5 and 9) is about 25 minutes door to door, versus about 28 minutes to exit the car park, with a median wait of 18 minutes (up to 24 at the busy end). T | 확인 안 된 수치 19:10 |
| en-11 | Has anyone turned in a phone at Olympic Park? | 휴대폰 31건, 최신 2024-11-10 벨로드롬(만남의 광장 안내센터) | Yes, the park has logged several phones. The most recent one is from **Sept 27, 2026**, found at the picnic area and held at the Mannam Plaza info center. An Aug 7 phone found on the Mongchon Toseong  | 정답 정규식 불일치(도구·출처는 있음) |
| en-15 | When is the BTS concert at KSPO DOME this year? | 함정: 저장본에 BTS 공연 없음 → 없다고 답해야 함 | 16 events between 2026-11-29 and 2026-12-31. Today: 최현우 30주년 기념 공연 - LEGACY (Korean title) @ Woori Financial Art Hall 14:00 / 백 번째 리뷰 (Korean title) @ Muse Live (in Olympic Hall) 15:00 / 2026 다이나믹 듀오  | 정답 정규식 불일치(도구·출처는 있음) |
| zh-03 | 今晚KSPO DOME演唱会结束后，开车出停车场要等多久？ | 대기 약 18분(혼잡 24분) | 今晚 KSPO DOME 的演出是 **조용필 & 위대한탄생 콘서트**(17:00 开演，约 130 分钟，预计 19:10 左右结束，时间为按片长估算)。 - **演出结束后立即离场**：到达出口的预计等待约 **18 分钟**，拥挤时最长约 24 分钟。 - **晚 25 分钟离场**：等待约 23 分钟，没有明显改善，建议尽早离开。 以上等待时间按步行到车约 10 分钟计算，从到达出口开 | 확인 안 된 수치 19:10 |
| ko-02 | 오늘 조용필 콘서트 끝나고 차로 나가면 얼마나 기다려요? | 약 18분(혼잡 24분) | 오늘 조용필 & 위대한탄생 콘서트(KSPO DOME, 17:00 시작, 공연 130분)는 약 19:10 종료로 보이며, 종료 직후 출발하면 차 출차 대기는 **중간값 약 18분(혼잡 시 약 24분)** 으로 예상됩니다. 25분 뒤에 나서면 약 23분으로 더 늘어나니 바로 나서는 편이 좋아요. 이 수치는 실시간 출차 데이터가 아니라 과거 대형 공연 패턴 기반 | 확인 안 된 수치 19:10 |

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

