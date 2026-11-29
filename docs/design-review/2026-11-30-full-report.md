# 올팍메이트 디자인 전체 검토 보고서 (2026-11-30, Impeccable)

보고만 하는 검토예요. 앱 코드는 바꾸지 않았고, 고칠 항목은 사용자가 번호로 고릅니다.

- 대상: 배포본 https://opmate.vercel.app (1부 지도 수정 679a912 배포 뒤) 11개 화면 — 홈 · 출차 예보 · 붐빔 캘린더 · AI 도우미 · 좌석 시야 · 유실물 · 생활체육 · 공연 상세(PF307297) · 더보기 · 개발자·MCP · 운영자 로그인. ko·en × 390px·1280px × 라이트·다크(88장, `screenshots/_tmp/design-review/<화면>-<ko|en>-<m|d>-<light|dark>.png`, 커밋하지 않음).
- 방법: Impeccable critique 절차대로 **하위 에이전트 2개를 격리**해 돌렸어요. A(디자인 리뷰: 스크린샷 35장 + 소스 확인, 검출기 결과를 보지 않음) → B(검출기 `impeccable detect` 11화면 + 소스, 터치 영역 측정, axe 요약; 스크린샷을 보지 않음) → 이 문서에서 종합. 검출기 JSON은 `docs/design-review/full/`에 있어요.
- 기준 문서: `DESIGN.md`(이번에 고대비 색·지도 핀 색·작은 모서리를 추가로 적음), `PRODUCT.md`, `.claude/skills/impeccable/reference/critique-rubric.md`.
- 한계: 리뷰 A는 모델이 스크린샷을 읽고 내린 판단이라 수치(픽셀·건수)는 소스·측정으로 확인한 것만 믿고, 나머지는 "보인다" 수준이에요. 1부 QA 스윕(기능 점검)에서 넘어온 표시 문제는 §6에 따로 있어요.

## 1. 요약

| 점수 | 값 | 띠 |
|---|---|---|
| critique(닐슨 휴리스틱 10개) | **24 / 40** | Acceptable(20–27) |
| audit(접근성·성능·테마·반응형·구현 일관성) | **13 / 20** | Acceptable(10–13) |
| 검출기(렌더링 11화면 + 소스) | 8건(warning 2 · advisory 6): 진짜 결함 5 · 의도된 예외 2 · 오탐 1 | D-074 대비 warning 12 → 2 |
| axe(WCAG 2.1 A/AA) | 162건 점검 위반 0 | 변화 없음 |
| 터치 영역(390px) | 24px(2.5.8) 확정 실패 0 · 44px 권고 미달 286/425 | 측정 |
| 문제 수 | **P0 0 · P1 11 · P2 44 · P3 43 = 98건**(A 95 + B 고유 3) | |

**총평.** 정보 설계는 이 제품만의 것이에요 — 모든 카드의 출처 점(실시간·저장본·예시), '예상·가정값' 표시, 첫 화면의 "계단 없는 길" 체크박스, 해요체 한 문장 요약, 출차 대기라는 분명한 수치. 접근성(axe 0, 다크·고대비, 스켈레톤·진행 표시줄)도 탄탄해요. 반면 **시각 언어는 기본형**(회색 바탕·흰 카드·초록 하나·Pretendard)이라 로고를 가리면 어느 공원의 서비스인지 알 수 없고, **홈·출차·유실물·개발자 화면이 4~7화면 길이**라 "한 화면 한 가지 일" 원칙과 어긋나요. 심사위원이 가장 먼저 걸릴 것은 신뢰를 깎는 작은 모순들이에요: 홈 요약 "공연이 없어 한산" 바로 아래 "주차장이 붐벼요", 출차 화면에서 같은 조건의 대기 시간이 31분과 22분, 초록으로 강조된 타일과 "추천 10분" 문장이 반대, 영어 화면에 남은 한국어 값(가격·연령·요일·배지).

**가장 큰 문제 5개**
1. **E1 출차 예보: 같은 조건(종료 후 10분)의 대기 시간이 한 화면에 31분·22분** — 위 비교 타일은 `predict_exit_wait`(출구 도착 기준 대기), 아래 귀가 카드는 `plan_trip_home`(차까지 10분 걸은 뒤 기준)이라 기준이 다른데 화면은 설명이 없어요. 도구 응답은 못 바꾸니 화면에서 기준 차이를 한 줄로 밝히거나 한 값만 보여야 해요(P1, 중간).
2. **E2 + H1 결론이 반대로 읽히는 문구** — 초록 강조 타일은 35분 뒤 출발, 문장은 "10분 뒤 출발 추천"(합계 기준으로 10분이 맞음). 홈 요약은 "한산할 것 같아요" 아래 "주차장이 붐벼요"(P1, 작음 둘 다).
3. **Ev3 + H8 영어 화면의 한국어 값** — 공연 상세의 요일·연령·가격("목요일(19:30)", "만 7세 이상", "전석 198,000원", "Book on 멜론티켓"), 홈 붐빔 배지 "여유", 유실물 품명 "카드지갑". UI 문자열은 번역됐지만 관객이 실제로 읽어야 할 값이 안 읽혀요(P1·P2, 중간).
4. **H2 + E13 + L1 + D1 긴 화면** — 홈 4,024px(4.8화면), 출차 4,457px, 유실물 52건 4,100px(전부 만료/연락됨인데 성공처럼 나열), 개발자 6,252px. 핵심 답 뒤에 끝없이 이어져요(P1·P2, 큼).
5. **G1 + C2 시각 정체성과 색 의미** — 장소(올림픽공원) 모티프가 로고 밖에 없고, 캘린더는 진한 초록 = 붐빔(나쁨), 홈 주차는 초록 = 원활(좋음), 배지는 빨강 = 붐빔으로 같은 초록이 반대 뜻을 가져요(P1, 중간~큼; 'One Green Rule'과 충돌).

## 2. 문제 목록(전체, 중요도순)

열: 번호 · 화면 · 문제(쉬운 말) · 왜 문제인지 · 심각도 · 고치면 좋아지는 것 · 고치는 방법 + Impeccable 명령 · 작업량(작음 1시간 이내 / 중간 반나절 / 큼 하루 이상) · 위험(README 스크린샷 변경 / 접근성 영향 / 기존 체계 충돌) · 근거 스크린샷(`screenshots/_tmp/design-review/`).
README 스크린샷 범위: 모바일 홈 첫 화면(1-home) · 출차(2-exit) · 좌석(3-seats) · AI 도우미(4-chat) · 내 공연 여정(5-journey), 데스크톱 ko·en 화면 모음. "예"는 그 캡처에 보이는 부분이 바뀐다는 뜻이에요.

### P1 (11건)

| 번호 | 화면 | 문제 | 왜 | P | 좋아지는 것 | 방법 + 명령 | 작업량 | 위험 | 근거 |
|---|---|---|---|---|---|---|---|---|---|
| E1 | 출차 | 같은 조건(종료 후 10분)의 대기 시간이 위 타일 31분, 아래 귀가 카드 22분 | 두 도구(`predict_exit_wait` 출구 도착 기준 / `plan_trip_home` 차까지 걸은 뒤 기준)의 기준이 다른데 화면이 설명하지 않음. "지어낸 수치 0건"을 내세우는 제품에서 가장 먼저 잡힘 | P1 | 숫자 신뢰 회복 | 도구 응답은 그대로 두고 화면에서 ① 귀가 카드에 "출구 도착 뒤 기준 22분(위 31분은 공연장 출발 기준)" 한 줄, 또는 ② 귀가 카드 대기 값을 숨기고 위 타일을 참조. `/impeccable harden exit` | 중간 | 스크린샷 2-exit 아래쪽(예, 작게) · 접근성 없음 · 충돌 없음(MCP 응답 불변) | exit-ko-m-light, exit-ko-d-light |
| E2 | 출차 | 초록 강조 타일은 "35분 뒤 · 대기 23분"인데 문장은 "추천: 10분 뒤 출발" | 초록 강조 = 추천 관습과 반대. 합계(10+31=41 < 35+23=58)로는 10분이 맞음 | P1 | 결론이 한 번에 읽힘 | 강조를 `best`에 맞추고 타일에 "출구까지 총 41분 / 58분" 표기. `/impeccable clarify exit` | 작음 | 2-exit 상단(예) · 없음 · 없음 | exit-ko-m-light |
| M1 | 더보기·탭 | 모바일에서 유실물 찾기가 하단 탭에도 더보기에도 없음 | 홈 바로가기(3.5화면 아래)로만 도달. 데스크톱 상단 내비에는 있음 | P1 | 핵심 기능 도달 | `app/more/page.tsx` items 첫 자리에 `/lost`. `/impeccable harden more` | 작음 | 없음 · 없음 · 없음 | more-ko-m-light |
| H1 | 홈 | "오늘은 공연이 없어 한산할 것 같아요" 바로 아래 "지금 공원 주차장이 붐벼요" | `lib/briefing.ts` head 와 주차 줄이 독립 생성. 첫 3초에 신뢰 손실 | P1 | 요약 문장의 신뢰 | 공연 0건 + 주차 혼잡이면 head 를 "공연은 없지만 지금 주차장은 붐벼요"로(4개 언어). `/impeccable clarify home` | 작음 | 1-home(예, 문장만) · 없음 · 없음 | home-ko-m-light, home-en-m-light |
| Ev3 | 공연 상세 | 영어 화면의 요일·연령·가격·예매처가 한국어("목요일(19:30)", "만 7세 이상", "전석 198,000원", "Book on 멜론티켓") | 외국인 관객이 가장 필요한 세 줄이 안 읽힘. 요일·전석·만 N세는 규칙으로 번역 가능 | P1 | 외국인 관객의 핵심 정보 | KOPIS 문자열 파서(요일 7개, 전석/R/S석, 만 N세 이상, 원 → ₩)로 4개 언어 변환, 예매처명 영문 병기. 챗봇 도구 응답은 건드리지 않고 화면 표시만. `/impeccable clarify event` | 중간 | 데스크톱 en 모음(예) · 없음 · 없음 | event-en-m-light |
| C2 | 캘린더·홈 | 진한 초록 = 붐빔(캘린더), 초록 = 원활(홈 주차), 빨강 배지 = 붐빔(상세) — 같은 색이 반대 뜻 | 색 의미가 제품 안에서 뒤집힘 | P1 | 상태 색 언어 통일 | 히트맵을 중립 → `--warn-bg` → `--bad-bg` 램프로 바꾸거나, 초록 램프를 유지하고 배지도 같은 램프 글자색으로. `/impeccable colorize calendar` | 중간 | 데스크톱 캘린더 모음(예) · 색만으로 뜻 전달 금지 유지 필요 · **충돌: 'One Green Rule'·`--heat-*` 토큰 재정의** | calendar-ko-m-light, home-ko-m-light |
| L1 | 유실물 | 52건을 4,100px 로 나열하는데 전부 "보관 기간 지남"/"주인 연락됨" — 찾을 수 있는 물건 0건인데 성공처럼 보임 | 끝까지 내려가야 "없다"를 앎 | P1 | 결과 상태를 먼저 알림 | 머리글 "현재 보관 중 0건 · 지난 기록 52건", 지난 기록은 접힘 + 연도별 그룹 + 20건 페이징. 데이터·마스킹은 그대로. `/impeccable distill lost` | 중간 | 없음(README 에 유실물 없음) · 없음 · 없음 | lost-ko-m-light |
| S1 | 좌석 | 공연장 세그먼트 3번째("우리금융아트홀"/"Woori Art Hall")가 390px 에서 카드 밖으로 잘림 | 선택지가 안 보이고 터치가 어려움 | P1 | 공연장 선택 가능 | 3칸 균등 그리드 + 2줄 허용, 또는 select. `/impeccable layout seats` | 작음 | 3-seats 상단(예, 줄바꿈) · 좋아짐 · 없음 | seats-ko-m-light, seats-en-m-light |
| H2 | 홈 | 모바일 4,024px(4.8화면): 공연 7 + 전시 4 + 주차 3단 + 날씨 + 붐빔 + 바로가기 + 공지 5 + 출처 15줄 | "한 화면 한 가지 일"과 정면 충돌. 이동 중 관객은 1.5화면 이상 안 내림 | P1 | 첫 화면 집중 | 홈을 요약 + 공연 보러 가요 + 주차/붐빔 한 줄 + 바로가기(1.8화면)로, 목록·전시·날씨 상세·공지는 "더 보기"/전용 화면으로. `/impeccable distill home` | 큼 | 1-home(예) · 없음 · **토스식 원칙과 일치**(충돌 아님) | home-ko-m-light |
| G1 | 전체 | 장소 모티프 없는 기본형 시각 정체성 — 로고를 가리면 어느 서비스인지 모름 | 심사에서 "깔끔하지만 기억에 안 남음" | P1 | 구별되는 첫인상 | 히어로에 공원 실루엣(평화의 문·몽촌토성 능선·88잔디마당) 단색 라인 일러스트, 큰 숫자 전용 타이포, 출처 점을 헤더 상태 표시로 승격. 토큰 밖 색 금지. `/impeccable bolder home` → `/impeccable delight` | 큼 | 1-home·데스크톱(예) · 이미지 alt 필요 · **주의: 새 자산(일러스트)은 DESIGN.md '새 컴포넌트 없음'과 경계** | home-ko-m-light, home-ko-d-light |
| H2-b | 출차 | (E13) 모바일 4,457px(5.3화면), 카드 8장 — 핵심 답은 1.3화면 안인데 귀가 비교·지도·산책·출처가 이어짐 | 끝이 없음 | P1 | 핵심 먼저 | 폼 + 2타일 + 차트만 1차, 나머지는 탭/"다음: 어떻게 갈까요". `/impeccable distill exit` | 큼 | 2-exit(예) · 없음 · 일치 | exit-ko-m-light |

### P2 (44건)

| 번호 | 화면 | 문제 | 왜 | P | 좋아지는 것 | 방법 + 명령 | 작업량 | 위험 | 근거 |
|---|---|---|---|---|---|---|---|---|---|
| E5 | 출차 | "예측 방법 보기"가 기본 펼침 — `data/raw/inout2025.csv`, 수식 `wait(t)=…` 700px | 관객 화면에 개발자 문장 | P2 | 길이·초점 | 기본 접힘 + 요약 한 줄("실제 입출차 2,259,594건 · 검증 오차 50.9대"). `/impeccable quieter exit` | 작음 | 2-exit(예) · 없음 · 없음 | exit-ko-m-light |
| G2 | 전체 | 이모지 7곳(🔍 검색 버튼, 📅 캘린더 추가, 🎪 3D 자리표시자, 🚗🚇🚶) | 아이콘 한 벌 원칙 위반, OS 마다 다르고 테마 밖 | P2 | 일관성 | `components/ui/Icon`에 search·calendar-plus·car·train·walk·stage 추가해 치환. `/impeccable polish` | 작음 | 3-seats·2-exit 일부(예) · 좋아짐 · 없음 | lost-ko-m-light, event-ko-m-light, exit-ko-m-light |
| G3 | 전체 | 선택 상태 3종(`chip-on` 테두리 옅은 초록 / `toggle-on` 꽉 찬 초록 / 흰 세그먼트) | 같은 뜻이 화면마다 다름. DESIGN.md 는 `chip-on` 테두리 없음이라 적었는데 CSS 는 테두리 있음 | P2 | 학습 가능 | 단일 선택 = 세그먼트, 필터 = `chip-on`으로 통일, `toggle-on` 제거, DESIGN.md 와 CSS 일치. `/impeccable polish` | 작음 | 2-exit 지도 토글·3-seats(예) · 없음 · 없음 | exit-ko-m-light, local-ko-m-light, seats-ko-m-light |
| G4 | 전체 | 날짜 표기 6종(2026-11-30 / 26.11.28 / 11/30/2026 / 12. 24. (목) / 12/4 / mm/dd/yyyy) | 영어에서 26.11.28 은 일.월.년으로 오독 | P2 | 읽기 | 로캘별 `Intl.DateTimeFormat` 한 벌, 네이티브 date input 에 형식 힌트. `/impeccable clarify` | 작음 | 작음 · 없음 · 없음 | local-ko-m-light, exit-ko-m-light, lost-ko-m-light |
| H3 | 홈 | 히어로에 이미지 없음 — 데스크톱 1,200px 중 60%가 빈 초록 | 밋밋함의 근원 | P2 | 첫인상 | 오른쪽 빈 영역에 역→공연장 미니 지도 라인 또는 공원 실루엣(G1). `/impeccable bolder home` | 중간 | 데스크톱(예) · alt · 주의(G1 과 같음) | home-ko-d-light |
| H4 | 홈 | 전시·행사 4건 썸네일이 전부 빈 회색 상자 | 미완성처럼 보임 | P2 | 깔끔 | 이미지 없으면 썸네일 칸 제거(텍스트 행). `/impeccable polish home` | 작음 | 없음(1-home 범위 밖) · 없음 · 없음 | home-ko-m-light |
| H5 | 홈 | 공지 5건 중 3건이 2021-02-24 | 죽은 정보 상시 노출 | P2 | 신선도 | 최근 180일만, 없으면 핫뉴스 2건 + "공지 전체 보기". 데이터는 그대로. `/impeccable distill home` | 작음 | 없음 · 없음 · 없음 | home-ko-m-light |
| H6 | 홈 | "만차 P4 06/06"의 뜻 — P-코드에 구역 이름 없음, 06/06 설명 없음 | 현실 용어 불일치 | P2 | 이해 | "P4 동2문 옆 · 최근 6일 모두 만차"처럼 풀어 쓰기 또는 칩 툴팁. `/impeccable clarify home` | 작음 | 없음 · 없음 · 없음 | home-ko-m-light |
| H7 | 홈 | 혼잡 척도 4가지(원활/혼잡/만차, 한산, 지수 32 여유, 실시간 인구 여유) | 같은 '붐빔'을 네 어휘로 | P2 | 비교 가능 | 공원 전체 한 척도(여유·보통·붐빔) + 주차는 하위로 "공원 여유 · 주차 혼잡". `/impeccable clarify home` | 중간 | 1-home 요약(예) · 없음 · 없음 | home-ko-m-light |
| H8 | 홈(en) | 영어 화면의 한국어 잔존: 배지 "여유"(서울시 level 원문), "nearby public lot: 위례성길" | 상태 배지가 안 읽힘 | P2 | 외국인 | level 문자열 키 매핑 번역(여유 → Quiet), 주차장명 로마자 병기, 데이터 제목은 "(한국어)" 표시. `/impeccable clarify home` | 작음 | 데스크톱 en(예, 작게) · 없음 · 없음 | home-en-m-light |
| H9 | 홈(en) | 시간대 칩 "6h 9h 12h" | 6시간 뒤로 읽힘 | P2 | 오독 방지 | "06:00" 또는 "6am". `/impeccable clarify home` | 작음 | 데스크톱 en(예) · 없음 · 없음 | home-en-m-light |
| H14 | 홈 | 터치 영역: "자세히 ›" 41×15, 출처 배지 ~21px, 계단 없는 길 체크박스 21×21 | 44px 권고 미달(24px 최소는 간격 예외로 통과) | P2 | 엄지 조작 | 링크 `py-2`, 체크박스 24px + 라벨 전체 클릭. `/impeccable harden home` | 작음 | 1-home 체크박스(예, 미세) · 좋아짐 · 없음 | home-ko-m-light |
| E3 | 출차 | 슬라이더 "10분 뒤 출발"에 최소·최대·눈금 없고 트랙이 짙은 회색 | 진행 막대처럼 보이고 범위를 모름 | P2 | 조작 | 양 끝 "10분/90분", 10분 눈금, 트랙 `--line`, 현재값 말풍선. `/impeccable clarify exit` | 작음 | 2-exit(예) · 좋아짐 · 없음 | exit-ko-m-light |
| E4 | 출차 | 차트에 y축 단위 없음, 20′ 점선 범례 없음 | 핵심 그래프 두 요소가 설명 없음 | P2 | 이해 | y축 "대기(분)", 점선 "출구 도착 20′" 라벨. `/impeccable clarify exit` | 작음 | 2-exit(예, 작게) · 좋아짐 · 없음 | exit-ko-m-light |
| E6 | 출차 | 귀가 화면의 지도가 "역에서 공연장까지" 방향 | 귀가 맥락에서는 공연장 → 역 | P2 | 맥락 일치 | 이 화면에서는 방향을 뒤집고 제목 "공연장에서 역까지"(TMAP 요청 좌표만 바꾸면 됨, 저장 없음). `/impeccable clarify exit` | 중간 | 2-exit 지도(예) · 없음 · TMAP 규칙 유지 필요 | exit-ko-m-light |
| E7 | 출차 | 산책 코스 첫 지점과 마지막 지점이 같고 사진 2장 반복 | 중복 | P2 | 길이 | 마지막 지점은 "↩ 평화의광장으로 돌아와요(8분)" 한 줄. `/impeccable harden exit` | 작음 | 없음 · 없음 · 없음 | exit-ko-m-light |
| E10 | 출차 | 한 줄에 선택 문법 두 가지("일반 길" 꽉 찬 초록 / "계단 없는 길" 흰 테두리 / 역 칩 굵은 테두리) | G3 | P2 | 일관 | 경로 종류 세그먼트, 역 `chip-on`. `/impeccable polish exit` | 작음 | 2-exit·5-journey(예) · 없음 · 없음 | exit-ko-m-light |
| E15 | 출차(en) | 영어 길 안내가 2단계("Exit 3 / KSPO DOME entrance")인데 "Route © TMAP" | 턴바이턴을 못 받는데 출처는 같음(알려진 한계) | P2 | 정직 | TMAP 단계 기계 번역 또는 "자세한 단계는 한국어에서" 표시. `/impeccable clarify exit` | 중간 | 데스크톱 en(예) · 없음 · 없음 | exit-en-m-light |
| E17 | 출차 | 카드 안 테두리 상자 2개("집까지 대중교통…", "지하철 실시간 도착 보기")와 귀가 선택 상자(검출기 nested-cards 2건) | DESIGN.md "카드 안에 카드 금지"; 추천 행 테두리는 의도된 예외지만 문서에 없음 | P2 | 규칙 일치 | 면 색 단계(`bg-ink-50`) 또는 구분선; 추천 행은 DESIGN.md 에 예외로 적기. `/impeccable polish exit` | 작음 | 2-exit(예, 작게) · 없음 · 없음 | exit-ko-m-light, `full/detect-exit-venue-kspodome.json` |
| C1 | 캘린더 | 모바일 칸의 "●3" — 검은 점 + 숫자, 범례는 색만 설명 | 기호 추측 | P2 | 이해 | 숫자만(행사 수) + 범례 "숫자 = 행사 수". `/impeccable clarify calendar` | 작음 | 데스크톱 캘린더(아니오, 모바일만) · 좋아짐 · 없음 | calendar-ko-m-light |
| C3 | 캘린더 | 오늘 표시 없음, 12월이 열리며 4일이 선택돼 있음(이유 없음) | 오늘로 돌아갈 길 없음 | P2 | 방향감 | 오늘 칸 링, "오늘" 버튼, 기본 선택에 "다음 공연일" 캡션. `/impeccable clarify calendar` | 작음 | 데스크톱(예, 작게) · 없음 · 없음 | calendar-ko-m-light |
| C6 | 캘린더 | 날짜 칸 39×39 | 44px 미달 | P2 | 터치 | 칸 44px, 간격 4px. `/impeccable harden calendar` | 작음 | 데스크톱(아니오) · 좋아짐 · 없음 | calendar-ko-m-light |
| Ch1 | AI 도우미 | 빈 상태가 화면의 60%, 안내 문장이 placeholder 와 동일 반복 | 제품이 무엇을 아는지 못 보여 줌 | P2 | 첫 대화 유도 | 빈 공간에 오늘 요약 한 줄 + 예시 답변 카드 1장(접힘). `/impeccable onboard chat` | 중간 | 4-chat(예) · 없음 · 없음 | chat-ko-m-light |
| S2 | 좌석·공연 상세 | 3D 자리표시자가 검정 400px 상자 + 🎪 | 화면의 가치가 안 보이고 서커스 이모지 | P2 | 첫인상 | 저해상 정적 렌더 1장 또는 좌석 배치 SVG 를 배경으로, 그 위에 "3D로 보기 · 7.9MB". `/impeccable delight seats` | 중간 | 3-seats(예) · alt · 없음 | seats-ko-m-light, event-ko-m-light |
| L2 | 유실물 | 중복 행 6쌍(같은 날짜·장소·품명) | 데이터 품질이 화면 품질로 | P2 | 깔끔 | 품명+날짜+장소 키로 묶고 "(중복 6건 합침)". `/impeccable harden lost` | 작음 | 없음 · 없음 · 도구 응답과 분리 필요 | lost-ko-m-light |
| L3 | 유실물·생활체육 | 검색 버튼이 🔍 이모지(글자 없음) | G2, 시각 라벨 없음 | P2 | 명확 | Icon search + "검색". `/impeccable polish lost` | 작음 | 없음 · 좋아짐 · 없음 | lost-ko-m-light |
| L5 | 유실물(en) | 영어 결과의 품명이 "카드지갑" | 외국인은 자기 물건인지 모름 | P2 | 외국인 | 품명 사전(지갑→wallet 등) 역번역 + 원문 병기. `/impeccable clarify lost` | 중간 | 없음 · 없음 · 챗봇 도구 응답은 불변 | lost-en-m-light |
| L6 | 유실물 | "유실물 문의: 올림픽공원 관리사무소"에 전화·링크 없음 | 행동으로 이어지지 않음 | P2 | 행동 | `tel:` 링크 + 운영 시간(공식 안내에서 확인된 값만). `/impeccable clarify lost` | 작음 | 없음 · 없음 · 사실 확인 필요 | lost-ko-m-light |
| Lo1 | 생활체육 | 필터 칩이 가로로 잘리고("스…", "Swimming poo") 스크롤 힌트 없음 | 네 번째 이후 선택지 존재를 모름 | P2 | 발견 | 오른쪽 페이드 + 마지막 칩 일부 노출, 또는 2줄 랩. `/impeccable layout local` | 작음 | 없음 · 없음 · 없음 | local-ko-m-light, local-en-m-light |
| Lo2 | 생활체육 | 이벤트 행 제목이 "올림픽수…"까지만 | 제목이 정보의 전부 | P2 | 읽기 | 태그 제거, 날짜 둘째 줄. `/impeccable typeset local` | 작음 | 없음 · 없음 · 없음 | local-ko-m-light |
| Lo3 | 생활체육 | 날짜 "26.11.28" | G4 | P2 | 오독 방지 | "2026-11-28". `/impeccable clarify local` | 작음 | 없음 · 없음 · 없음 | local-ko-m-light |
| Ev1 | 공연 상세 | 주요(초록 채움) 버튼이 한 화면에 3개(저장·예매·무대 보기) | "주요 버튼 하나" 위반 | P2 | 초점 | 저장만 primary, 예매는 외부 링크 스타일(↗), 무대 보기는 secondary. `/impeccable quieter event` | 작음 | 데스크톱 모음(예) · 없음 · 일치 | event-ko-m-light |
| Ev2 | 공연 상세 | 역 행마다 "길 보기 ↗" 두 개, 인라인 "↗"가 다음 줄 고아 | 어느 것이 계단 없는 길인지 헷갈림 | P2 | 명확 | 한 행 = 한 버튼, 계단 없는 길은 세그먼트. `/impeccable clarify event` | 작음 | 데스크톱(예) · 좋아짐 · 없음 | event-ko-m-light, event-en-m-light |
| Ev5 | 공연 상세 | 첫 화면에 '언제·어디'가 없음(기간·장소는 2.3화면 아래) | 맞는 공연인지 확인 전에 저장부터 권함 | P2 | 확인 | h1 아래 한 줄 "2026-12-24 ~ 12-27 · KSPO DOME · 120분". `/impeccable clarify event` | 작음 | 데스크톱(예, 한 줄) · 없음 · 없음 | event-ko-m-light |
| Ev7 | 공연 상세 | 카드 순서 저장 → 길 → 정보 → 좌석 → 출차 | 결정 순서(정보 → 저장 → …)와 다름 | P2 | 흐름 | 정보 카드를 첫 번째로 또는 Ev5 요약줄. `/impeccable layout event` | 작음 | 데스크톱(예) · 없음 · 없음 | event-ko-m-light |
| M2 | 더보기 | 첫 타일이 "개발자 · MCP" | 관객 메뉴 첫 자리에 개발자 문서 | P2 | 우선순위 | 유실물 → 생활체육 → 좌석 → 캘린더 → 운영자 → 개발자. `/impeccable distill more` | 작음 | 없음 · 없음 · 없음 | more-ko-m-light |
| D1 | 개발자 | 모바일 6,252px, 도구 설명 ko+en 병기(영어 화면도 한국어 먼저) | 길이 2배 | P2 | 읽기 | 현재 로캘 문장만 + "원문 보기", 도구 목록 아코디언(도구 description 데이터 자체는 불변). `/impeccable distill developers` | 중간 | 데스크톱 모음(예) · 없음 · 없음 | developers-ko-m-light |
| D2 | 개발자 | 데이터셋 표 머리글 "tierdataset" 붙음, "출처" 열 잘림, S/A/B/X 뜻 없음 | 표를 읽을 수 없음 | P2 | 읽기 | 머리글 "등급 · 데이터셋 · 출처", 등급 범례 한 줄, 모바일은 출처 둘째 줄. `/impeccable clarify developers` | 작음 | 데스크톱(예, 작게) · 없음 · 없음 | developers-ko-m-light |
| D3 | 개발자 | 코드 블록 가로 잘림, 복사 버튼 없음 | 1차 행동(복사) 불편 | P2 | 행동 | 복사 버튼 + `pre-wrap`. `/impeccable polish developers` | 작음 | 데스크톱(예, 작게) · 버튼 라벨 필요 · 없음 | developers-ko-m-light |
| D4 | 개발자 | 데이터셋 링크 15px 높이(59개 중 42개) | 44px 미달 | P2 | 터치 | 행 전체 링크 + `py-2`. `/impeccable harden developers` | 작음 | 없음 · 좋아짐 · 없음 | developers-ko-m-light |
| A1 | 운영자 | 로그인 화면이 "데모 비밀번호 / 입장"뿐 — 안에 무엇이 있는지, 비밀번호를 어디서 받는지 없음 | 심사위원·운영자 모두 막다른 길 | P2 | 안내 | 한 문단 소개 + 흐림 처리한 미리보기 1장 + "데모 비밀번호는 제출 문서에". 비밀번호 값은 어디에도 쓰지 않음. `/impeccable onboard admin` | 작음 | 없음 · 없음 · 운영자 응답 캐시 금지 유지 | admin-ko-m-light |
| G8-a | 하단 탭(en) | "AI Assistant Exit / Forecast" 2줄 — 'AI Assistant Exit' 탭처럼 읽힘(기존 한계) | 라벨 오독 | P2 | 외국인 | 폭 기준 축약 라벨("Exit", "Crowd"). `/impeccable typeset` | 작음 | 데스크톱 아니오·모바일 en 캡처 없음 · 없음 · 없음 | home-en-m-light |
| G8-b | 출차 | /exit 경로 JS 626KB(기존 한계) | 느린 망 3초 | P2 | 속도 | 차트·지도 외 분할. `/impeccable optimize exit` | 중간 | 없음 · 없음 · D-073 결과물 유지 | — |
| B2 | 지도 핀 | 핀 글자 10px(EV·LIFT)·11px(숫자) — DESIGN.md 12px 하한 위반(검출기 소스) | 규칙 위반 | P2 | 규칙 일치 | 12px 로 올리거나 DESIGN.md 지도 핀 절에 크기 예외 명시. `/impeccable typeset` | 작음 | 5-journey·2-exit 지도(미세) · 좋아짐 · 없음 | `full/detect-source.json` |

### P3 (43건)

| 번호 | 화면 | 문제 | 왜 | P | 좋아지는 것 | 방법 + 명령 | 작업량 | 위험 | 근거 |
|---|---|---|---|---|---|---|---|---|---|
| G5 | 전체 | 페이지 제목 패턴 3종(홈 없음·채팅 카드 안 h1·나머지 PageTitle) | 리듬 | P3 | 일관 | 채팅도 PageTitle. `/impeccable polish chat` | 작음 | 4-chat(예) · 없음 · 없음 | chat-ko-m-light |
| G6 | 전체 | 출처 범례 순서가 화면마다 다름(실시간·저장본 ↔ 저장본·실시간) | 점 색 재해석 | P3 | 일관 | 실시간 → 저장본 → 예시 고정. `/impeccable polish` | 작음 | 없음 · 없음 · 없음 | exit-ko-m-light |
| G7 | 전체 | 데이터 출처 카드가 모든 화면 바닥 300~600px | 각주가 본문만큼 | P3 | 길이 | 한 줄 요약 + 펼치기(KOGL 표기는 펼친 안에 유지). `/impeccable quieter` | 작음 | 없음 · 없음 · 출처 표기 의무 유지 | home-ko-m-light |
| G8-c | 전체 | 콜드 스타트 0.5~0.9초(기존 한계) | 첫 요청 | P3 | — | 구조 과제(D-073). | 큼 | — | — |
| H10 | 홈(en) | "12/02 (Wed)" 2줄 | 표 리듬 | P3 | 정렬 | 날짜 열 폭 고정. `/impeccable typeset home` | 작음 | 데스크톱 en(예, 미세) · 없음 · 없음 | home-en-m-light |
| H11 | 홈 | 바로가기 4칸 중 2칸이 바로 아래 탭과 중복 | 같은 목적지 두 번 | P3 | 공간 | 탭에 없는 것(유실물·좌석·생활체육·산책)으로. `/impeccable distill home` | 작음 | 없음 · 없음 · 없음 | home-ko-m-light |
| H12 | 홈(데스크톱) | 2열 바닥 불균형(오른쪽 옆 ~700px 빈 공간) | 분배로 보임 | P3 | 균형 | 공지를 왼쪽 아래로 또는 바로가기를 오른쪽 하단으로. `/impeccable layout home` | 중간 | 데스크톱(예) · 없음 · 없음 | home-ko-d-light |
| H13 | 홈 | 3단 혼잡 바가 연속값(53%)을 표현 못 함 | 어디쯤인지 안 보임 | P3 | 정보 | 단일 트랙 + 53% 마커 + 구간 경계. `/impeccable polish home` | 작음 | 없음 · 없음 · 없음 | home-ko-m-light |
| E8 | 출차 | 사진 캡션 "✓" 뜻 없음(코드상 제철) | 기호만 | P3 | 이해 | "지금 제철" 배지 또는 삭제. `/impeccable clarify exit` | 작음 | 없음 · 없음 · 없음 | exit-ko-m-light |
| E9 | 출차 | 이모지 🚗🚇🚶 | G2 | P3 | 일관 | 아이콘. `/impeccable polish exit` | 작음 | 2-exit(예, 작게) · 없음 · 없음 | exit-ko-m-light |
| E11 | 출차 | 공연일 입력 "11/30/2026"(브라우저 로캘) | 한국어 화면에 월/일/연 | P3 | 오독 방지 | 라벨 "(연-월-일)". `/impeccable harden exit` | 작음 | 2-exit(예, 미세) · 없음 · 없음 | exit-ko-m-light |
| E12 | 출차 | 공연장 select 값 "KSPO DOME(체조" 잘림 | 좁은 2열 | P3 | 읽기 | 괄호 제거 또는 전폭. `/impeccable typeset exit` | 작음 | 2-exit(예) · 없음 · 없음 | exit-ko-m-light |
| E14 | 출차(en) | "Wait 31 / min", "Go home by car vs Go home by / subway" 줄바꿈 | 큰 숫자가 갈라짐 | P3 | 읽기 | `whitespace-nowrap`, 제목 "Car vs Subway". `/impeccable typeset exit` | 작음 | 데스크톱 en(예) · 없음 · 없음 | exit-en-m-light |
| E16 | 출차(en) | 산책 코스 3번째 지점 사진 2장이 빈 틀(로딩 실패 추정) | 미확인 | P3 | 깔끔 | `onError`에서 사진 블록 숨김(재현 필요). `/impeccable harden exit` | 작음 | 없음 · 없음 · 없음 | exit-en-m-light |
| C4 | 캘린더 | "행사 +60 · 주말 +0 · 계절 -2 (기본 20)" 산식 노출 | 관객에게 무의미 | P3 | 단순 | "왜 붐비나요 ▸"로 접기. `/impeccable quieter calendar` | 작음 | 데스크톱(예, 작게) · 없음 · 없음 | calendar-ko-m-light |
| C5 | 캘린더 | 모든 날이 최소 "행사 1건"(장기 전시 매일 집계) | 잡음 | P3 | 정보 | 장기 전시는 "상설"로(화면 집계만, 도구 응답 불변). `/impeccable distill calendar` | 작음 | 데스크톱(예) · 없음 · 도구 응답 분리 필요 | calendar-ko-d-light |
| C7 | 캘린더(en) | "1 events" 복수형 | 문법 | P3 | 영어 | ICU plural. `/impeccable clarify calendar` | 작음 | 데스크톱 en(예, 미세) · 없음 · 없음 | calendar-en-d-light |
| C8 | 캘린더 | 선택 링이 검정 2px(브랜드도 포커스도 아님) | '오늘'로 오해 | P3 | 구분 | 선택 = 깊은 초록 링, 오늘 = 점. `/impeccable polish calendar` | 작음 | 데스크톱(예) · 포커스 링과 구분 필요 · 없음 | calendar-ko-m-light |
| Ch2 | AI 도우미 | 제안 칩 6개(데스크톱 2줄) | 4개 초과 | P3 | 선택 | 4개 + "다른 질문 ▸". `/impeccable distill chat` | 작음 | 4-chat(예) · 없음 · 없음 | chat-ko-d-light |
| Ch3 | AI 도우미 | 제목이 카드 안 h1 | G5 | P3 | 일관 | PageTitle. | 작음 | 4-chat(예) · 없음 · 없음 | chat-ko-m-light |
| Ch4 | AI 도우미 | 모바일 페이지가 뷰포트보다 55px 커서 바닥 "비공식 시연 서비스예요"가 탭에 가려짐 | 면책 문구 안 보임 | P3 | 법적 문구 | 카드 높이 `100dvh − 헤더 − 탭 − 푸터`. `/impeccable layout chat` | 작음 | 4-chat(예, 미세) · 없음 · 없음 | chat-ko-m-light |
| Ch5 | AI 도우미 | 전송 버튼 비활성 색이 연초록(활성처럼) | 관습 | P3 | 상태 | `opacity-40` + ink-300. `/impeccable polish chat` | 작음 | 4-chat(예, 미세) · 없음 · 없음 | chat-ko-m-light |
| Ch6 | AI 도우미 | 새 대화·이력·지우기 없음 | 되돌릴 길 없음 | P3 | 통제 | 헤더 "새 대화". `/impeccable harden chat` | 작음 | 4-chat(예) · 없음 · 없음 | chat-ko-m-light |
| S3 | 좌석 | 시야 4등급 색(초록·노랑·주황·빨강)이 상태색 토큰 밖 | 토큰 밖 색 | P3 | 체계 | `--ok/--warn/--bad` + 중간 1단계 토큰 추가, DESIGN.md 기재. `/impeccable colorize seats` | 작음 | 3-seats(예) · 대비 확인 · **충돌: 새 색 토큰** | seats-ko-m-light |
| S4 | 좌석 | "이 자리에서 무대 보기"를 눌러도 3D 미로드 상태의 동작을 화면이 말하지 않음 | 순서 안 보임 | P3 | 안내 | 버튼 문구 "3D 열고 이 자리 보기(7.9MB)", 안내문을 폼 위로. `/impeccable onboard seats` | 작음 | 3-seats(예, 작게) · 없음 · 없음 | seats-ko-m-light |
| S5 | 좌석 | "무대 배치 점검" 끝무대 초록 테두리가 선택인지 강조인지 불명 | 조작 여부 | P3 | 명확 | 세그먼트 토글 또는 캡션. `/impeccable clarify seats` | 작음 | 3-seats(예) · 없음 · 없음 | seats-ko-m-light |
| S6 | 좌석 | 검정 상자 안 검정 상자("대표 자리 바로 보기") | 카드 안 카드 | P3 | 규칙 | 칩만 두고 상자 제거. `/impeccable polish seats` | 작음 | 3-seats(예) · 없음 · 없음 | seats-ko-m-light |
| L4 | 유실물 | 날짜 placeholder "mm/dd/yyyy" | G4 | P3 | 라벨 | 보이는 라벨 "잃어버린 날 이후". `/impeccable harden lost` | 작음 | 없음 · 좋아짐 · 없음 | lost-ko-m-light |
| L7 | 유실물 | "보관 기간 지남"이 중립 회색 | 불가 상태처럼 안 보임 | P3 | 상태 | 글자 흐리게 + 행 전체 흐림. `/impeccable colorize lost` | 작음 | 없음 · 대비 유지 · 없음 | lost-ko-m-light |
| L8 | 유실물 | 행 전체가 링크인지 "›"만인지 불명 | 터치 목표 | P3 | 조작 | 행 전체 링크 + active 면. `/impeccable harden lost` | 작음 | 없음 · 좋아짐 · 없음 | lost-ko-m-light |
| Lo4 | 생활체육 | 선택 칩 테두리(`chip-on`) | G3 | P3 | 일관 | 통일. | 작음 | 없음 · 없음 · 없음 | local-ko-m-light |
| Lo5 | 생활체육 | 공지 아코디언 제목이 잘려 펼치기 전 내용 가늠 불가 | 두 번 눌러 한 번 읽음 | P3 | 읽기 | 제목 2줄 허용. `/impeccable layout local` | 작음 | 없음 · 없음 · 없음 | local-ko-m-light |
| Ev4 | 공연 상세 | "📅 캘린더에 추가", 🎪 | G2 | P3 | 일관 | 아이콘. | 작음 | 데스크톱(예, 작게) · 없음 · 없음 | event-ko-m-light |
| Ev6 | 공연 상세 | 정보표 라벨 열이 좁아 "관람 / 연령", "KSPO / DOME" 줄바꿈 | 울퉁불퉁 | P3 | 정렬 | 포스터 아래 전폭 표. `/impeccable typeset event` | 작음 | 데스크톱(아니오) · 없음 · 없음 | event-ko-m-light |
| Ev8 | 공연 상세(en) | "Save as my show"/"Add to calendar" 두 줄 쌓임 | 관계 약화 | P3 | 정렬 | 두 버튼 전폭 또는 아이콘만. `/impeccable typeset event` | 작음 | 데스크톱 en(예) · 없음 · 없음 | event-en-m-light |
| M3 | 더보기 | 붐빔 캘린더가 탭과 더보기에 중복 | 자리 낭비 | P3 | 공간 | 유실물로 교체(M1). | 작음 | 없음 · 없음 · 없음 | more-ko-m-light |
| M4 | 더보기·헤더 | 설정이 두 곳(헤더: 글자·다크·언어 / 더보기: 고대비) | 고대비를 못 찾음 | P3 | 발견 | 헤더 달 버튼을 "화면" 시트로 통합. `/impeccable layout` | 작음 | 모든 캡처 헤더(예) · 좋아짐 · 없음 | more-ko-m-light |
| M5 | 더보기 | 5번째 타일이 홀로 남는 2열 | 미완성 느낌 | P3 | 균형 | 6번째(유실물) 추가로 해결. | 작음 | 없음 · 없음 · 없음 | more-ko-m-light |
| D5 | 개발자 | 도구 시그니처 monospace 22px 두 줄(제목보다 큼) | 위계 | P3 | 위계 | 17px, 인자는 muted. `/impeccable typeset developers` | 작음 | 데스크톱(예, 작게) · 없음 · 없음 | developers-ko-m-light |
| A2 | 운영자 | 입력에 보이는 라벨 없음, 잠금·오류 문구 미확인 | 실패 시 안내 | P3 | 복구 | 라벨 + "비밀번호가 달라요. N분 뒤 다시". `/impeccable harden admin` | 작음 | 없음 · 좋아짐 · 운영자 응답 캐시 금지 | admin-ko-m-light |
| A3 | 운영자 | 페이지가 상단 1/3만 씀 | 비어 보임 | P3 | — | A1 로 해결. | 작음 | 없음 · 없음 · 없음 | admin-ko-m-light |
| B1 | 개발자 | 도구 설명 단락 3개의 마지막 줄에 한 단어만 남음(검출기 straggler, advisory) | 타이포 | P3 | 읽기 | `text-wrap: pretty`(토큰 영향 없음). `/impeccable typeset developers` | 작음 | 없음 · 없음 · 없음 | `full/detect-developers.json` |
| B3 | 운영자 차트 | 막대 hover 색 `rgba(139,149,161,0.15)` 리터럴(토큰 치환에서 남은 1건) | 토큰 밖 | P3 | 체계 | `color-mix(in srgb, var(--muted) 15%, transparent)`. `/impeccable polish admin` | 작음 | 없음 · 없음 · 없음 | `full/detect-source.json` |
| B4 | 출차 지도 | 지도 뷰포트 테두리를 검출기가 '카드 속 카드'로 분류 | **오탐** — 타일 가장자리 액자 | 기록만 | — | 그대로 둠. | — | — | `full/detect-exit-venue-kspodome.json` |

## 3. 화면별 상세

각 화면의 잘된 점과 문제 번호. 전체 문장은 리뷰 A 원문(`screenshots/_tmp/design-review/assessment-A.md`)과 근거 B(`assessment-B.md`)에 있어요(둘 다 커밋하지 않음, 보고서에 요지를 옮겼어요).

- **홈** (`home-ko-m-light.png`, `home-en-m-light.png`, `home-ko-d-light.png`, `home-ko-m-dark.png`): 잘된 점 — 히어로가 한 가지 일(공연 고르기 → 길·입장·좌석·출차)을 정확히 말하고 "계단 없는 길로 안내"가 첫 화면에 있음, 요약 카드 리듬, 주차 "가장 붐볐던 때의 53% 수준(추정) · 계산 방법 보기". 문제 — H1 H2 H3 H4 H5 H6 H7 H8 H9 H10 H11 H12 H13 H14, G1.
- **출차 예보** (`exit-ko-m-light.png`, `exit-en-m-light.png`, `exit-ko-d-light.png`, `exit-ko-m-dark.png`): 잘된 점 — "종료 후 10분 → 대기 31분 / 35분 → 23분" 2타일, 중앙값·90% 곡선과 "비슷한 공연 8건", 지도 범례와 "경로 © TMAP", 다크에서 amber 전환. 문제 — E1 E2 E3 E4 E5 E6 E7 E8 E9 E10 E11 E12 E13(H2-b) E14 E15 E16 E17.
- **붐빔 캘린더** (`calendar-ko-m-light.png`, `calendar-en-d-light.png`): 잘된 점 — 한 달이 한 화면, 선택일 → 공연 → 출차 예보 흐름, 칸 `aria-label`에 날짜·수준·점수. 문제 — C1 C2 C3 C4 C5 C6 C7 C8.
- **AI 도우미** (`chat-ko-m-light.png`, `chat-ko-d-light.png`, `chat-ko-m-dark.png`): 잘된 점 — 정직한 면책, 핵심 과업을 덮는 제안 칩, 엄지 영역 입력창. 문제 — Ch1 Ch2 Ch3 Ch4 Ch5 Ch6.
- **좌석 시야** (`seats-ko-m-light.png`, `seats-en-m-light.png`): 잘된 점 — 7.9MB 옵트인, "이 열은 1~17번까지", 끝무대 56% / 돌출무대 71% 설명 가능한 추정. 문제 — S1 S2 S3 S4 S5 S6.
- **유실물** (`lost-ko-m-light.png`, `lost-en-m-light.png`): 잘된 점 — "이렇게 바꿔서 찾았어요: 지갑", 마스킹 안내, 상태 배지. 문제 — L1 L2 L3 L4 L5 L6 L7 L8.
- **생활체육** (`local-ko-m-light.png`, `local-en-m-light.png`): 잘된 점 — 공지·강좌·이벤트가 한 카드에 접힘, 강좌 행 한 줄. 문제 — Lo1 Lo2 Lo3 Lo4 Lo5.
- **공연 상세** (`event-ko-m-light.png`, `event-en-m-light.png`, `event-ko-d-light.png`): 잘된 점 — 여정 순서대로 한 페이지, 저장 범위 한 문장, KOPIS 면책. 문제 — Ev1 Ev2 Ev3 Ev4 Ev5 Ev6 Ev7 Ev8 (Ev9 = S2).
- **더보기** (`more-ko-m-light.png`): 잘된 점 — 큰 타일, 고대비 설명. 문제 — M1 M2 M3 M4 M5.
- **개발자·MCP** (`developers-ko-m-light.png`, `developers-en-m-light.png`): 잘된 점 — 개발자의 질문 순서, 코드 블록 토큰 색. 문제 — D1 D2 D3 D4 D5 B1.
- **운영자 로그인** (`admin-ko-m-light.png`): 잘된 점 — 타이밍 안전 비교·IP 잠금, 과장 없음. 문제 — A1 A2 A3 B3.

**페르소나 레드플래그(요지)**: 한 손 모바일 사용자는 E2(강조 반대)·E3(눈금 없음)·H14(작은 표적)에서 막히고, 스크린리더 사용자는 C1("●3")·S3(색+퍼센트만)·C8(선택 링 ≈ 포커스 링)에서, 경계값을 찌르는 사용자는 L1·L2·E1·E7·H8·C7·Ev3·E15·S1 을 스크린샷으로 모읍니다. 처음 온 외국인 관객(미나)은 Ev3·E15·L5·G8-a, 휠체어 사용자(준호)는 H14·Ev2·E6 과 주차장 ♿ 배지의 뜻(장애인 주차면? 진입 가능?)에서 막혀요.

## 4. 추천 묶음

- **A. 내일 정오 전에 안전하게 할 수 있는 것** (각 1시간 이내, README 스크린샷과 눈에 띄는 차이 없음 또는 문장·한 줄 수준, 토큰 안): H1, E2, M1, M2, M3, M5, S1, H4, H5, H6, H8, H9, H14, E3, E4, E7, E8, E11, E12, E16, C1, C3, C6, C7, C8, L2, L3, L4, L6, L7, L8, Lo1, Lo2, Lo3, Ev2, Ev5, D2, D3, D4, D5, A2, B1, B2, B3, G6 — **예상 10~14시간**(한 사람 기준, 검증 포함). 그중 심사 효과가 큰 최소 묶음: **H1 · E2 · M1 · S1 · H8/H9 · Ev5 · D2**(약 3시간).
- **B. 효과가 크지만 README 스크린샷 재촬영이 필요한 것**: E1, E5, E6, E10/G3, G2, G4, H3, H7, Ev1, Ev3, Ev7, S2, C2, Ch1, Ch2, Ch4, Ch5, L1, L5, D1, E14, E15, G7, G5/Ch3 — **예상 2~3일**(스크린샷·GIF·a11y 재검증 포함). C2 와 S3 는 토큰 규칙 변경이라 DESIGN.md 결정이 먼저예요.
- **C. 공모전 이후로 미룰 것**: G1, H2, H2-b(E13), H12, M4, Ch6, S3, A1, C5, G8-a/b/c, E17 — **예상 1~2주**(정보 구조·시각 정체성 작업).

## 5. 지난 D-074 대비

- D-074에서 "안 고침"으로 둔 항목 재평가: 출차 지도 테두리 → 여전히 오탐(B4, 그대로). 출차 '차로 vs 지하철' 선택 상자 테두리 → 의도된 예외지만 DESIGN.md 에 예외가 없음(E17, 문서화 또는 면 색). 출차 '예측 방법' 기본 열림 → 이번엔 **P2(E5)**로 올림(관객 화면에 개발자 문장 700px). 칩 높이 32px → 44px 권고 미달 286/425 의 일부(H14·C6·D4). AI 도우미 빈 상태 문구 중복 → **P2(Ch1)**로 올림. 영어 하단 탭 줄바꿈 → G8-a(P2). /exit JS 626KB → G8-b. 콜드 스타트 → G8-c.
- D-074에서 고친 4건(자리표시자 대비, 좌석 제목 단계, 홈 공영주차장 상자, 개발자 줄 길이)은 재발 없음(검출기 warning 12 → 2).
- 이번에 새로 나온 것: 위 표의 나머지 전부(특히 E1·E2·H1·Ev3·C2·L1·S1·M1 은 지난번 4개 화면·"작은 것만" 조건 때문에 보고에서 빠졌던 항목이에요).

## 6. 1부 QA 스윕에서 넘어온 표시 문제(낮음)

1부 `scripts/qa-sweep.ts`(로컬 222건·배포 202건, 기능 버그 0건 — D-075)에서 표시·디자인 성격만 추렸어요.

| 번호 | 화면 | 문제 | 왜 | P | 방법 + 명령 | 작업량 | 위험 |
|---|---|---|---|---|---|---|---|
| Q1 | 헤더(en·ja·zh) | 글자 크기 버튼의 보이는 글리프가 "가+" — 비한국어 화면 111곳에서 한글로 잡힘 | 외국어 사용자에게 뜻 없는 글자(스크린리더 이름은 번역돼 있음) | P3 | 로캘별 글리프("A+", "あ+", "字+") 또는 아이콘. `/impeccable polish` | 작음 | 모든 캡처 헤더(예, 미세) · 없음 · 없음 |
| Q2 | AI 도우미 | 답변 중 제안 칩이 비활성인데 시각 차이가 없어 '눌러도 반응 없음'으로 보임 | 상태 가시성 | P3 | 비활성 칩 `opacity-50` + "답을 찾고 있어요…" 옆으로 이동. `/impeccable polish chat` | 작음 | 4-chat(아니오, 답변 중에만) · 없음 · 없음 |
| Q3 | 공연 상세·좌석 | 대표 자리 칩("플로어 앞" 등)을 누르면 3D 로드가 시작되지만 그 순간 화면이 아무 말이 없음(S4와 같은 뿌리) | 지연 피드백 | P3 | 칩 누른 즉시 "3D 불러오는 중(7.9MB)" 스켈레톤. `/impeccable onboard seats` | 작음 | 3-seats(아니오) · 없음 · 없음 |
| Q4 | 운영자 | 빈 비밀번호로 "입장"을 눌러도 화면 변화 없음(서버 왕복 뒤 같은 화면) | 오류 인식 | P3 | `required` + 빈 값 안내 문구(A2와 묶음). `/impeccable harden admin` | 작음 | 없음 · 좋아짐 · 운영자 응답 캐시 금지 유지 |
| Q5 | 개발자·운영자 | 데이터 품질 보고서 응답 8~9초(실시간 확인 대기) 동안 화면이 기다림을 설명하지 않음 | 상태 가시성 | P3 | "41종을 실시간으로 확인 중(최대 8초)" 진행 문구. `/impeccable clarify developers` | 작음 | 없음 · 없음 · 응답 내용 불변 |

기능 버그로 분류돼 1부에서 고친 것: 지도(D-075, 둔촌오륜역 → KSPO DOME). 외부 원인·기존 한계로 둔 것: `get_data_quality_report` 의 빈 `sources`(도구 응답 불변 원칙), 챗봇 IP 당 분당 8회 제한(보호 동작).
