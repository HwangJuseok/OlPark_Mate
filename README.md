<div align="center">

<img src="public/icons/icon-512.png" width="96" alt="올팍메이트 로고: O와 P가 땅 위에 나란히 선 두 그루 나무" />

# 올팍메이트

**한국체육산업개발 데이터 37종을 어떤 AI든 바로 꽂아 쓰는 공개 창구(MCP 도구 16종)**<br />
**그 위에서 외국인·교통약자 공연 관객에게 4개 언어로 답하는 올림픽공원 안내 서비스**

<sub>함께 쓰는 사람: 산책하는 시민 · 생활체육을 찾는 근처 주민 · 공원 운영자(주차·출차 예보 대시보드)</sub>

[서비스 바로 쓰기](https://opmate.vercel.app) · [MCP 연결하기](#mcp-서버) · [결과 한눈에](#문제와-결과) · [출차 예측 검증](#출차-모델-정확도) · [운영](#운영)

[![검증 (린트·타입·테스트)](https://github.com/HwangJuseok/OlPark_Mate/actions/workflows/ci.yml/badge.svg)](https://github.com/HwangJuseok/OlPark_Mate/actions/workflows/ci.yml)
[![데이터 월간 갱신](https://github.com/HwangJuseok/OlPark_Mate/actions/workflows/refresh-data.yml/badge.svg)](https://github.com/HwangJuseok/OlPark_Mate/actions/workflows/refresh-data.yml)
![접근성 WCAG 2.1 AA 위반 0](https://img.shields.io/badge/%EC%A0%91%EA%B7%BC%EC%84%B1%20WCAG%202.1%20AA-%EC%9C%84%EB%B0%98%200%EA%B1%B4-2ea44f)
![4개 언어](https://img.shields.io/badge/%EC%96%B8%EC%96%B4-ko%20%C2%B7%20en%20%C2%B7%20ja%20%C2%B7%20zh-0c8541)

2026 한국체육산업개발(주) 공공데이터 활용 경진대회 응모작

</div>

<div align="center">
<img src="screenshots/ko/01-home-top.png" width="760" alt="PC 홈: 왼쪽에 '공연 보러 가요' 제목, AI에게 바로 묻는 입력창, 보러 갈 공연 고르기 링크, 오른쪽에 다가오는 공연 카드(D-day, 이 공연 준비하기)" />
<br /><sub>PC 홈 — AI에게 바로 묻기 · 다가오는 공연 · 공연 고르기</sub>
</div>

> **대표 장면** — 계단을 피해야 하는 외국인 관객이 Claude 데스크톱에 영어로 묻습니다. *"Is there step-free access from the subway to KSPO DOME?"*
> Claude는 올팍메이트 앱 코드 없이 우리 MCP 도구 `get_station_access`만 불러 답합니다: 올림픽공원역(5·9호선) 엘리베이터에서 계단 없이 약 10분(753 m), 둔촌오륜역(9호선)은 약 16분(1,122 m).
> 같은 도구 16종을 우리 4개 언어 도우미도 그대로 씁니다 — 공식 MCP 클라이언트로 같은 질문을 한 전체 기록은 [docs/mcp-demo.md](docs/mcp-demo.md).

<div align="center">
<img src="screenshots/mcp-desktop-short.gif" width="480" alt="Claude 데스크톱에 영어로 계단 없는 길을 묻자 올팍메이트 MCP 도구(역에서 공연장까지 계단 없는 길)를 불러 올림픽공원역 엘리베이터에서 약 10분이라고 답하는 화면" />
</div>

## 문제와 결과

| 구분 | 확정된 것 | 아직 확정되지 않은 것 |
|---|---|---|
| AI 도우미 | 먼저 커밋한 계획으로 한 번만 돌린 holdout-3(60문항): 함정 제외 정답 41/47(87%), 함정 13/13에서 '없다/모른다'([결과](docs/chat-eval-holdout3.md)). 외부에서 쓴 문항으로 돌린 이전 holdout-2: 정답 **12/13**, 함정 8/8에서 '없다/모른다', 지어낸 수치 0건([결과](docs/chat-eval-holdout2.md)) | holdout-3 은 표본을 늘렸지만 윌슨 95% 신뢰구간이 [74.8, 94.0]%이고, 문항을 이 저장소 코드를 본 Claude Code 가 써서(외부 작성 아님) 오염 위험이 더 큼. 틀린 6문항 중 4문항은 주차 요금·수용 대수 질문을 규칙 경로가 주차 현황으로 답한 결함(평가 후 결함 수정, 재평가 안 함). holdout-2 는 정답 문항 13개로 신뢰구간 [66.7, 98.6]% |
| MCP | 앱 코드 없이 공식 MCP 클라이언트(Claude)가 배포 서버의 도구만으로 영어 질문 3개에 답한 기록, Claude 데스크톱 커넥터 화면([기록](docs/mcp-demo.md)) | — |
| 출차 예보 | 11/29 실전 1회(KSPO DOME+올림픽홀, 규칙·예측을 공연 전에 커밋): 3시간 총 출차 실측 1,713대에 나우캐스트 오차 **96대**(평균 곡선 681대)([결과](docs/live-scoring/2026-11-29-result.md)). 사전 곡선은 직전 같은 공연장·요일 곡선보다 유의하게 나음(Holm p=0.024, [검증](docs/exit-curve-validation.md)) | 나우캐스트는 사전 등록 분석에서 오차 32% 감소(320.3 대 473.3대, Holm p=0.031)였지만 연속 공연 묶음 보수 재분석 p=0.065. 실전 채점에서 사전 고정 곡선은 10분 MAE 80.1로 평균 곡선(75.7)보다 나빴음. 실전 채점은 공연 1회 |
| 품질 | 접근성 axe 점검 **216건** 위반 0건([보고서](docs/a11y-report.md)) · 자동 테스트 254개 · 깨끗한 클론에서 `npm ci && npm test && npm run validate:all` 로 모든 검증 표 재현 | — |

- **문제**: 2025년 올림픽공원에서 공연 등으로 저녁 출차가 몰린 날이 **95일**이었고, 공연이 끝난 뒤 초과 출차의 90%가 빠지기까지 **중앙값 90분**이 걸렸습니다(`scripts/validate-exit-model.ts`, 입출차 학습 2,259,594건). 외국인·교통약자 관람객은 한국어 공지만으로는 주차·귀가·계단 없는 길을 찾기 어렵습니다.
- **결과**: 한국체육산업개발 데이터 37종을 하나의 엔진으로 묶어, 같은 도구 16종을 4개 언어 AI 도우미(사람)와 MCP(AI 에이전트)로 열었습니다. 자세한 수치는 [출차 모델 정확도](#출차-모델-정확도) · [AI 도우미 정확도](#ai-도우미-정확도) · [검증 종합](docs/model-validation.md).

**기관과 생태계에 돌려주는 것**
1. 데이터 문제 12종(행 수 상한 3 · 요청 인자 부재·응답 과대 2 · 값 없음 3 · 원본 절단 1 · 날짜·갱신 2 · 보관 위치 비구조화 1)과 재현 근거·재제공 요청서 — [docs/data-feedback.md](docs/data-feedback.md), [docs/data-request-inout2025.md](docs/data-request-inout2025.md)
2. 정제 데이터 CSV 4종(시간대별 주차 기준선 2025 · 주차장 혼잡도 기록 · 월별 주차 대수 · 편의시설 좌표) — 원본 이용허락이 '제한 없음'인 것만, 원본 이름·출처 표기·가공 내용과 함께 [data/open](data/open/README.md)
3. 누구나 붙여 쓰는 MCP 창구 — 아래 [MCP 서버](#mcp-서버)

설계 결정 근거: [docs/decisions.md](docs/decisions.md) · 검증 단서와 옮긴 세부 기록: [docs/appendix-evidence.md](docs/appendix-evidence.md)

## MCP 서버

`https://opmate.vercel.app/api/mcp` (Streamable HTTP, 인증 없음). 연결 방법은 [/developers](https://opmate.vercel.app/developers)에 있습니다.

`get_events` · `get_parking_status` · `predict_exit_wait` · `plan_trip_home` · `get_station_access` · `get_weather` · `get_crowd_calendar` · `search_lost_items` · `search_faq` · `get_notices` · `get_park_news` · `suggest_park_course` · `get_local_sports` · `find_facilities` · `get_ops_forecast` · `get_data_quality_report`

```bash
claude mcp add --transport http olpark https://opmate.vercel.app/api/mcp
```

**외부 AI가 실제로 쓴 기록**([docs/mcp-demo.md](docs/mcp-demo.md), `scripts/mcp-demo.ts`): 앱 코드 없이 공식 MCP 클라이언트로 배포 서버에 접속해, Claude가 MCP 도구만으로 영어 질문 3개에 답했습니다. 그중 하나:

> **Q.** Is there step-free access from the subway to KSPO DOME?<br />
> **도구** `plan_trip_home` → **A.** Yes, there is a step-free route. Take Line 5 or 9 to Olympic Park Station and use the station elevator. From there it's about a 10-minute walk (753 m) to KSPO DOME. *(출처: 한국체육산업개발 데이터, TMAP 보행자 경로)*

Claude 데스크톱 커넥터로 같은 질문을 한 화면은 맨 위 대표 장면에 있습니다.

**다른 기관·개발자가 그대로 쓰는 법**
1. **연결**: `claude mcp add --transport http olpark https://opmate.vercel.app/api/mcp` — 다른 MCP 클라이언트는 같은 주소를 Streamable HTTP 로 넣으면 됩니다(인증 없음, 도구는 모두 읽기 전용).
2. **도구 목록·입출력 스키마**: `GET https://opmate.vercel.app/api/tools/_list` 가 16종의 이름·설명·입력 JSON Schema 를 돌려주고, 도구 하나는 `GET /api/tools/<name>?lang=ko` 로 바로 부를 수 있습니다. 사람용 안내는 [/developers](https://opmate.vercel.app/developers), 코드는 [lib/tools/index.ts](lib/tools/index.ts)(`TOOLS` 배열 — 여기 넣은 도구가 MCP·챗봇·REST 에 함께 열림).
3. **새 데이터 붙이기**(어댑터 1개 = 데이터 1개): `lib/data/adapters/<key>.ts` 에 [`createAdapter`](lib/data/adapter.ts)로 어댑터를 만들고 [lib/data/index.ts](lib/data/index.ts)의 `adapters` 에 등록, 출처 이름·기관·주소는 [lib/data/registry.ts](lib/data/registry.ts)에 한 줄 추가합니다. 실시간 → 저장본 → 예시 폴백과 출처 표시는 어댑터가 자동으로 붙입니다.

## 시연

<div align="center">
<img src="screenshots/demo.gif" width="300" alt="시연: 홈 → 공연 고르기 → 내 공연 여정 → 계단 없는 길 지도 → 내 좌석 시야 → 주차 위치 저장 → 출차 예보 → AI 도우미" />
<br /><sub>홈(AI에게 바로 묻기·다가오는 공연) → 공연 고르기 → 내 공연 여정 → 계단 없는 길 지도 → 내 좌석에서 본 무대 → 주차 위치 저장 → 출차 예보 → AI 도우미 (약 40초, <code>scripts/demo-gif.ts</code>로 자동 녹화)</sub>
</div>

## 무엇을 하나요

한국체육산업개발 데이터 37종을 하나의 엔진으로 묶어, 사람은 4개 언어 웹앱(PWA, 홈 화면에 설치 가능)으로, AI 에이전트는 MCP 서버로 같은 도구를 씁니다.

1. **외국인 관객을 위한 4개 언어 AI 도우미 + MCP 개방** — 공연·주차·귀가·역에서 가는 길(♿ 계단 없는 길)·유실물·날씨를 물으면 공공데이터 도구로 답하고 출처를 붙입니다. 같은 도구 16종을 MCP로 열어 Claude·ChatGPT 같은 외부 AI도 그대로 씁니다.
   - **위치·내 공연 기반 답변**: '내 위치로 찾기'를 누르면(허락한 경우만, 저장하지 않음) 시설을 가까운 3곳으로 OSM 보행로 거리·도보 시간과 함께 답하고(계단 없는 길 설정 반영, 공원에서 1 km 넘게 떨어지면 위치를 쓰지 않고 알림), 저장한 '내 공연'이 있으면 출차·귀가 질문에 그 공연장·날짜로 답합니다.
   - **행동 버튼**: 답 아래에 지도에서 보기·계단 없는 길·전화 버튼을 도구 결과의 실제 좌표·번호로만 만들어 붙입니다.
   - **다음 질문 칩**: 답에서 부른 도구별로 미리 정한 이어 물을 질문 2개를 보여 줍니다(LLM 이 지어내지 않음).
2. **내 공연 여정과 역→공연장 지도** — 홈에서 공연을 고르면 '도착(역에서 가는 길·주차) → 입장 게이트 → 내 좌석 → 공연 후(출차·귀가)' 타임라인이 뜹니다. 공원 둘레 5개 역을 걷는 시간 순으로 고르고, '계단 없는 길' 스위치를 켜면 엘리베이터·리프트에서 출발하는 길로 바뀝니다(TMAP 보행자 경로, 못 받으면 OSM 기준 경로로 표시). 주차 위치 메모는 이 브라우저에만 저장돼요.
3. **공연일 출차 예보** — 2025 입출차 2,259,594건으로 "지금 출발 vs 25분 뒤" 대기시간을 비교하고 차와 지하철 중 귀가 방법을 추천합니다. 대기는 공연장을 나선 뒤 차까지 걸어(10분 가정) **출구에 닿는 시각 기준**으로 계산합니다. 사전 예측은 행사일 평균 곡선과 통계적으로 같은 수준이라, 보통/혼잡 시 범위와 근거(비슷한 행사 수)를 함께 보여 줍니다. 공연 시작 +30분부터는 실시간 주차 대수로 보정한 출차량을 더합니다([출차 모델 정확도](#출차-모델-정확도)). 붐비면 근처 공영주차장(22곳, ♿ 거르기)을 권합니다.
4. **운영자 대시보드** — 행사일 수요 예보(만차 예상, 안내 인력·임시주차장 제안), 공연 중 실시간 보정 출차량, 데이터 품질 리포트. **대형 공연장 공연이 ±60분 안에 겹치면** 공연 목록·좌석 합·임시주차장 개방 시각·안내 인력을 경고합니다(운영자가 화면에서 정하는 규칙, [docs/ops-rules.md](docs/ops-rules.md) — 예: 2026-11-29 KSPO DOME·올림픽홀 17:00, 좌석 합 17,452석).

<details>
<summary><b>그 밖의 기능</b> (내 공연·좌석 시야·붐빔 캘린더·유실물·생활체육 등 전체 표)</summary>

| | 기능 | 쓰는 데이터 |
|---|---|---|
| ⭐ | **내 공연** — 공연 상세에서 보러 가는 날(휴연일 제외)을 골라 저장하면 홈 초록 영역(PC는 오른쪽 카드, 휴대폰은 입력창 아래 한 줄)에 그 공연과 D-day가 뜨고, "여정 보기"로 아래 여정 카드로 갑니다. 저장 전에는 같은 자리에 다가오는 공연(대형 공연장 우선)이 보여 "이 공연 준비하기"로 바로 고를 수 있어요. 그날 시작·종료 예상 시각과 **역에서 가는 길**(가까운 역별 도보 시간, ♿ 엘리베이터·리프트에서 계단 없이 가는 길, 카카오맵 길 보기)을 보여 주고, 출차 예보·내 좌석 시야로 바로 갑니다. 휴대폰 캘린더에 추가(.ics, 2시간 전 알림)도 됩니다. 서버에 저장하지 않고 이 브라우저에만 둡니다 | KOPIS 요일별 시작 시각·러닝타임, TMAP 보행자 경로, 서울시 지하철 엘리베이터·출입구 리프트 위치 |
| 🏠 | **오늘 요약** — 오늘 공연 수를 크게, 주차·교통·날씨는 한 줄씩. 공원 주차장이 붐비면 근처 공영주차장을 바로 권합니다 | 공연정보·KOPIS, 실시간 주차, 기상청, 공영주차장 |
| 💬 | **AI 도우미** (한국어·영어·일본어·중국어) — 공연·주차·날씨·유실물·산책 코스·생활체육을 물으면 데이터로 답하고, 답에 쓴 출처를 함께 보여 줍니다 | 도구 16종(아래 MCP와 같은 도구) |
| 🚗 | **공연 후 출차 예보** — "지금 출발 vs 25분 뒤" 대기시간 비교, 차와 지하철 중 귀가 방법 추천. 공연을 고르면 그날 시작·종료 예상 시각과 추천 출발 시각. 역까지 걷기는 TMAP 실제 경로이고, **집까지 대중교통**은 주요 목적지 9곳을 창으로 띄워 빠른 순·요금순·환승 적은 순으로 볼 수 있습니다 | 2025 입출차 기록 2,259,594건, KOPIS 공연 일정·좌석 수, 날씨, TMAP 보행자·대중교통 |
| 🅿️ | **근처 공영주차장** — 공원 주차장이 '혼잡·만차'면 카드에서 펼쳐 추천순 4곳을 먼저 보여 줍니다. '전체 보기' 창에서 22곳을 추천순·가까운 순·요금 낮은 순·자리 많은 순으로 정렬하고, ♿ 장애인 전용 주차구역이 있는 곳만 거를 수 있습니다. 시영 주차장은 실시간 빈자리가 나옵니다 | 서울시 공영주차장 안내·실시간 주차대수, 전국주차장정보표준데이터(송파구·강동구) |
| 💺 | **좌석 시야** — 예매한 자리(층·구역·열·번호)를 넣으면 KSPO DOME·핸드볼경기장·우리금융아트홀 3D 모델에서 1인칭 시야와 가림 정도, 끝무대·돌출무대 비교를 보여 줍니다 | 실감형 콘텐츠(공연장 3D) |
| 📅 | **붐빔 캘린더** — 날짜별 예상 붐빔과 그 이유(행사·주말·계절), 서울시 실시간 인구 | 공연·대관, 서울시 도시데이터 |
| 🔎 | **유실물 찾기** — 습득물 공고를 물건·장소·날짜로 검색하고, 공고의 이관 안내로 **안내센터 보관 중 / 경찰서로 이관됨 / 확인 필요**를 구분해 문의처(안내센터 전화·경찰민원24)를 알려 줍니다(개인정보는 가림) | 유실물 공고 |
| 🏃 | **생활체육** (더보기) — 스케이트장·테니스장·수영장·스포츠센터(올림픽·일산) 강좌·축구장·도서관·근처 체육시설. 공지는 누르면 내용·이미지가 펼쳐지고, 옛 글은 지금 소식처럼 보이지 않게 뺍니다 | 한국체육산업개발 시설 공지·강좌, 전국체육시설 |
| 📊 | **운영자 대시보드** — 행사일 수요 예보(만차 예상, 안내 인력·임시주차장 제안), 운영현황 추이, 사후 리포트, 데이터 품질 리포트. 개발자·MCP 안내도 여기서 들어갑니다 | 출차 모델, 혼잡도 이력, 전체 데이터 상태 |

</details>

- **배포 주소: https://opmate.vercel.app** (Vercel 서울 리전, 실제 키로 동작)
- **활용 데이터**
  - **한국체육산업개발 37종**: 실시간 30 · 저장 파일 3 · 행 수 초과→파일 3 · 응답 형식 이상→샘플 1(2026-12-01 점검). 값을 받을 수 없던 3종(테니스장 예약현황 · 스포츠센터 월회원 이용현황 · 공연 포스터 정보)은 목록에서 뺐습니다. 11개 기관이 함께 제공하는 '한국문화정보원 외_공연정보(통합)'은 한국체육산업개발 데이터로 세지 않고 아래 다른 기관 데이터로 옮겼습니다. 실제 호출 점검 결과는 [DATA_STATUS.md](DATA_STATUS.md)에 있습니다.
  - **다른 기관 9종**:

    | 기관 | 데이터 |
    |---|---|
    | 한국문화정보원 외 10개 기관(한국체육산업개발 포함) | 한국문화정보원 외_공연정보(통합) — 한국체육산업개발(주) 연계분만 조회(`keyword` 인자) |
    | 예술경영지원센터 | KOPIS 공연예술통합전산망 |
    | 기상청 | 단기예보. 키가 없을 때는 Open-Meteo로 대신 받음 |
    | 국민체육진흥공단 | 편의시설, 전국체육시설 |
    | 서울특별시 | 실시간 도시데이터, 지하철 도착, 공영주차장 안내·실시간 주차대수, 지하철역 엘리베이터·출입구 리프트 위치, 지하철역 좌표 |
    | 공공데이터포털 | 전국주차장정보표준데이터(송파구·강동구) |
    | SK오픈API | TMAP 장소 검색·보행자 경로·대중교통(저장본) · **지도 패널의 실시간 보행자 경로**(요청 때마다 서버에서 받아 그리고 저장하지 않음, 하루 상한 있음) |
    | OpenStreetMap 기여자(ODbL) | 지도 타일, 보행로 네트워크로 계산한 폴백 경로([docs/osm-routes.md](docs/osm-routes.md)) |

  - SK오픈API(TMAP)는 무료 한도가 작아 챗봇·도구는 `scripts/build-venue-access.ts` 로 만든 저장본만 읽고, 이 저장본은 약관을 고려해 공개 저장소에 두지 않고 배포 환경에만 둡니다.

## 화면

넓은 화면(1280px)은 위쪽 메뉴, 좁은 화면(휴대폰)은 아래 탭으로 바뀝니다. PC 화면을 먼저, 휴대폰 화면을 그 아래에 둡니다.

| 홈 | AI 도우미 | 출차 예보 |
|---|---|---|
| ![홈](screenshots/ko/01-home.png) | ![AI 도우미 — 현재 위치 기준 가까운 화장실 3곳과 지도 버튼·다음 질문 칩](screenshots/ko/02-chat.png) | ![출차 예보](screenshots/ko/03-exit.png) |

| 붐빔 캘린더 | 좌석 시야 | 유실물 찾기 |
|---|---|---|
| ![붐빔 캘린더](screenshots/ko/04-calendar.png) | ![좌석 시야](screenshots/ko/05-seats.png) | ![유실물 찾기](screenshots/ko/06-lost.png) |

| 생활체육 | 운영자 대시보드 | 개발자·MCP (대시보드 안) |
|---|---|---|
| ![생활체육](screenshots/ko/07-local.png) | ![운영자 대시보드](screenshots/ko/08-admin.png) | ![개발자·MCP](screenshots/ko/09-developers.png) |

| 내 공연 여정 · 지도(일반 길, 역 선택 칩) | 계단 없는 길 스위치를 켠 모습(OSM 기준 경로) |
|---|---|
| ![내 공연 여정과 지도](screenshots/ko/10-journey.png) | ![계단 없는 길, OSM 기준 경로](screenshots/ko/11-journey-osm.png) |

유실물·운영자·개발자·여정 화면은 위쪽만 담았습니다. 영문 화면은 [screenshots/en](screenshots/en)에 있습니다. 지도 경로는 배포에서 TMAP 실시간 경로를 먼저 그리고 못 받으면 OSM 기준 경로를 그립니다 — 이 캡처(2026-12-01 다시 찍음)는 TMAP 을 부르지 않고 찍어 두 장 모두 OSM 기준 경로입니다.

### 휴대폰(좁은 화면, 390px)

<table>
  <tr>
    <td align="center"><img src="screenshots/mobile/1-home.png" width="200" alt="휴대폰 홈: AI에게 바로 묻는 입력창, 그 아래 다가오는 공연 한 줄(D-day), 다른 공연 고르기 링크" /></td>
    <td align="center"><img src="screenshots/mobile/5-journey.png" width="200" alt="내 공연 여정: 역에서 공연장까지 지도, 입장, 좌석, 공연 후" /></td>
    <td align="center"><img src="screenshots/mobile/2-exit.png" width="200" alt="출차 예보: 종료 후 10분 출발과 35분 출발의 출구 대기를 나란히 비교" /></td>
    <td align="center"><img src="screenshots/mobile/4-chat.png" width="200" alt="휴대폰 AI 도우미: 현재 위치 기준 가까운 화장실 3곳의 거리·도보 시간, 지도에서 보기 버튼, 다음 질문 칩" /></td>
  </tr>
  <tr>
    <td align="center"><sub>홈 — 묻고 바로 답 받기</sub></td>
    <td align="center"><sub>역에서 공연장까지(♿ 계단 없는 길)</sub></td>
    <td align="center"><sub>공연 후 언제 나갈까</sub></td>
    <td align="center"><sub>AI 도우미 — 현재 위치 기준 가까운 화장실</sub></td>
  </tr>
</table>

## 검증

| 무엇을 | 어떻게 | 문서 |
|---|---|---|
| 모델 검증 종합 | 계획을 계산 전에 커밋(sha256) → 결과 → 대조 실험 → 민감도 → 한계. `npm run validate:all` 한 번으로 모든 표를 다시 만듭니다 | [docs/model-validation.md](docs/model-validation.md) |
| 출차 곡선(사전) | 시간 순 홀드아웃(행사 18건) · 기준 모델 3개 · 행사 단위 부트스트랩 4,000회 · Holm 보정 · 2024-07 외부 검증 | [docs/exit-curve-validation.md](docs/exit-curve-validation.md) |
| 실시간 보정 나우캐스트 | 후보 3개를 월 단위 전진 교차검증으로 고르고, 홀드아웃은 한 번만 평가 · 음성·양성 대조 | [docs/nowcast-validation.md](docs/nowcast-validation.md) |
| 고점유일·총 출차량·피크 | 연계 데이터(시간 단위) 304일 · L2/Firth 로지스틱·단순 규칙 · Brier·보정표 · 기준 65/69/73% | [docs/ops-validation.md](docs/ops-validation.md) |
| 누출·민감도·구간 | 계획한 누출 점검 6개 · 평소값 정의 3가지(블록 단위는 결과가 같음) · 80/90% 구간 실제 포함률 | [docs/leakage-check.md](docs/leakage-check.md) |
| 독립 검토 | 분석 맥락이 없는 별도 에이전트가 재현·누출·과장·통계를 검토. 지적 11개와 사후 분석(예정 종료 정렬·군집 부트스트랩·전체 보정) | [docs/review-log.md](docs/review-log.md) · [docs/review-checks.md](docs/review-checks.md) |
| 공연일 실시간 채점 | 2026-11-29 KSPO DOME + 올림픽홀 — 사전 예측과 나우캐스트를 각각 공연 전 커밋(sha256)하고, 5분 수집 뒤 고정 규칙으로 채점. 결과: 3시간 총 출차 실측 1,713대, 나우캐스트 오차 96대 · 평균 681대 · 기존 565대; 사전 고정 곡선 MAE 80.1(평균 75.7) | [사전](docs/live-scoring/2026-11-29.md) · [나우캐스트](docs/live-scoring/2026-11-29-nowcast.md) · [결과](docs/live-scoring/2026-11-29-result.md) |
| AI 도우미 | 40문항(4개 언어, 함정 5) · 저장본·시각 고정 재현 · LLM/규칙 두 경로 | [docs/chat-eval.md](docs/chat-eval.md) |
| MCP 외부 연결 | 공식 클라이언트 → 배포 서버 → Claude 가 도구만으로 답한 전체 기록 | [docs/mcp-demo.md](docs/mcp-demo.md) |
| 데이터 품질 | 발견한 문제와 개방 요청 | [docs/data-feedback.md](docs/data-feedback.md) |
| 외부 API 지연 | 어댑터 49종(2026-11-30 측정 당시)을 3회씩 재어 느린 원인·조치·외부 원인 여부를 전/후로 표로 | [docs/api-latency.md](docs/api-latency.md) |

데이터에서 찾은 큰 문제 3가지(입출차 원본 절단·운영현황 수치 없음·공지 날짜 일괄 적재)는 [부록](docs/appendix-evidence.md#4-데이터에서-찾은-큰-문제-3가지)과 [docs/data-feedback.md](docs/data-feedback.md)에 있습니다.

## 운영

- **월간 갱신 — 심사 기간에는 제출본 고정을 위해 일부러 꺼 두었습니다.** `refresh-data.yml`(매월 2일 06:00 KST, 파일데이터·실시간 저장본·주차장·역 엘리베이터 위치·문서를 새로 받아 바뀌면 커밋)이 있고, 마지막 수동 실행은 2026-11-28 `workflow_dispatch` **성공**입니다(Actions 기록). 제출 직전 push 없이 시험 실행하니 도구 응답 골든 27건이 데이터 변화로 달라져, 심사 중 자동 커밋이 배포 데이터를 바꾸지 않게 껐습니다. 심사가 끝나면 `gh workflow enable refresh-data` 로 다시 켜고, 첫 실행 뒤 `npm run golden:check` 차이를 데이터 변화·의도한 변경·결함으로 나눠 골든을 다시 만듭니다(절차: [부록](docs/appendix-evidence.md#6-데이터-파이프라인과-점검-명령)).
- **LLM 비용** — 모델 `claude-haiku-5-5`, 답 최대 1,024 토큰, 도구 왕복 최대 3회.
  - 하루 예산 상한: `CHAT_DAILY_BUDGET_USD` 기본 **$0.15**([lib/chat/budget.ts](lib/chat/budget.ts)). 하루 추정 지출이 이를 넘으면 그날(KST 자정까지)은 LLM 을 부르지 않고 **규칙 기반 답**으로 바꿉니다([app/api/chat/route.ts](app/api/chat/route.ts), `fallbackReason: "daily budget"`). LLM 오류(키 만료·장애·지출 한도)도 같은 규칙 기반 답으로 넘어가며, 규칙 기반 답도 같은 도구(실시간 → 저장본 → 예시)를 씁니다. 같은 첫 질문은 10분간 응답을 재사용하고, IP 당 분당 8회·질문 1,000자로 제한합니다.
  - 규칙으로 먼저 답한 비율: 배포와 같은 라우팅으로 돌린 평가 78문항 중 7문항(개발용 3/40 · holdout-1 2/17 · holdout-2 2/21, [docs/chat-eval-d085-2026-12-01.md](docs/chat-eval-d085-2026-12-01.md) 등). 같은 실행의 LLM 비용은 78문항 $0.0455 였습니다.
  - 월 예상: 하루 예산 $0.15 는 1문항 약 $0.0006(위 평가 78문항 실측 $0.0455) 기준 하루 약 250문항, 인스턴스 하나 기준 월 약 $4.5 이고, 이를 넘는 질문은 규칙 기반 답으로 처리합니다([tests/daily-budget-fallback.test.ts](tests/daily-budget-fallback.test.ts)). '1회 약 1원, 월 3만 질의 약 3~4만 원'([docs/ops-plan.md](docs/ops-plan.md) 2절)은 하루 예산을 풀었을 때의 추정입니다.
  - **하드 상한**: Anthropic Console 에서 이 앱의 API 키가 속한 조직에 **월 지출 한도 $100** 을 걸었습니다(조직 단위, 2026-12-01). 위 하루 예산은 서버리스 인스턴스마다 따로 세는 보조 장치입니다. 한도에 닿거나 크레딧 소진·인증 오류·과부하로 API 가 실패하면 /api/chat 은 오류 대신 규칙 기반 답(같은 도구·저장본)으로 안내합니다([tests/llm-error-fallback.test.ts](tests/llm-error-fallback.test.ts) — 400·429·401·529 흉내).
- **장기 주차 보정의 한계** — 낮 시간 혼잡 단계에서 빼는 장기 주차 추정분 약 870대는 2026-11-30 하룻밤의 심야 실측 하나(01:00 ~ 01:55, 1,086 ~ 1,094대)에 근거한 추정입니다. 그래서 화면·챗봇·MCP 는 혼잡 단계와 함께 **원시 대수를 그대로 보여 줍니다**([docs/parking-scope.md](docs/parking-scope.md)).
- **호스팅·점검**: Vercel Hobby(무료, 서울 리전). push 마다 GitHub Actions(`ci.yml`)가 린트·타입 검사·테스트·수치 대조·골든 비교·검증 표 재생성 대조를 돌리고, 매일 05:00 KST Vercel Cron 이 실시간 API 캐시를 예열하고 연결 상태를 점검합니다(커밋된 데이터는 바꾸지 않음). 계획 전체는 [docs/ops-plan.md](docs/ops-plan.md).
- **보안**: 운영자 화면은 `ADMIN_PASSWORD` 가 없으면 배포에서 로그인을 막고, 매일 도는 갱신 주소는 Vercel Cron 만 받으며, 키 값은 코드·로그·문서·커밋 어디에도 남기지 않습니다.

## 출차 모델 정확도

[docs/model-results.md](docs/model-results.md)의 요약입니다. 좋은 점과 한계를 함께 적었습니다.

| 항목 | 값 |
|---|---|
| 학습 데이터 | 2025년 실제 입출차 기록 **2,259,594건**(수집 원본 2,411,225건에서 잘린 131일을 뺀 학습 건수, 문화데이터광장 API로 수집). 저녁 출차 급증으로 행사일 95일을 감지 |
| 공연 정보 | KOPIS 2025 올림픽공원 공연 127건. 감지한 행사일 95일 중 **93일**에 그날 열린 공연장·**좌석 수**(KSPO DOME 15,000 · 핸드볼경기장 5,003 · 올림픽홀 2,452 …)·요일별 시작 시각을 붙임 |
| 제외한 데이터 | 원본이 잘린 131일. 8·9·11·12월이 정확히 65,534행에서 끊겨 있음(재제공 요청서 [docs/data-request-inout2025.md](docs/data-request-inout2025.md)) |
| 검증 방법 | 시간 순 홀드아웃(2025-09-13 ~ 12-07, 행사 18건). 학습에 쓰지 않은 뒤쪽 기간으로 평가 |
| 10분당 출차 대수 오차(MAE) | **50.9대**. 기준 a(행사일 평균 곡선) 51.7대 · 기준 b(직전 같은 공연장·요일) 71.6대 · 기준 c(좌석 수 비례) 59.1대 (`scripts/validate-exit-model.ts`) |
| 기준 모델과의 차이(행사 단위 부트스트랩 4,000회, Holm 보정) | 평균 곡선 대비 **0.7대, 95% CI [-8.0, 9.4] — 유의하지 않음**(Holm p=0.866) · 직전 같은 공연장·요일 대비 20.7대 [5.9, 35.7] 유의(Holm p=0.024) · 좌석 비례 대비 8.2대 [0.9, 15.7] Holm p=0.05(경계, 0.05 미만 아님) |
| 90% 출차 완료 시각 오차 | 채택 16.7분 · 평균 곡선 15분 — **이 지표는 채택 모델이 조금 나쁨**(차이 유의하지 않음) |
| 출차 피크 구간 적중률(±10분) | 채택 44% · 평균 곡선 39% · 좌석 비례 28% (유의한 차이 없음) |
| 외부 검증(2024-07, 15138735) | 같은 방법으로 행사일 6일 감지 → MAE 채택 45.3 · 평균 곡선 54.1 — **표본이 6일뿐이라 우열 판단 불가** |
| 추정값 | 출구 처리량 27.3대/분. 실시간 주차 점유율은 실시간 API와 같은 **세 구역(동2·남2·북2)** 범위로 계산: 2025 세 구역 하루 최대 재차 98분위 **3,073대**를 분모로, 혼잡 42% · 만차 55%(예전에는 공원 전체 기준 3,279대·55%·69%를 세 구역 값에 써서 덜 붐비게 보였음 — [docs/parking-scope.md](docs/parking-scope.md), `scripts/calibrate-parking.ts`). 낮 시간대에는 실시간 대수에서 장기 주차 추정분 868대(2026-11-30 심야 실측에 근거한 추정)를 뺀 대수로 단계를 매기고, 원시 대수와 함께 보여 줌([운영 근거](#운영)) |
| **실시간 보정 나우캐스트**(종료 100분 전 입력) | 사전 고정 분석: 종료 후 3시간 총 출차량 오차 **320.3대 vs 평균 473.3대**, 차이 153.1 [29.0, 279.1], 같은 가설 안 Holm p 0.031. 사후 분석: 연속 공연 8묶음 군집 부트스트랩 p 0.065, 주 가설 5개 전체 Holm p 0.16, 학습 기간 교차검증 개선 5.3% → **확정되지 않음**. 10분 MAE는 49.5 vs 52.3으로 유의하지 않음. 80%·90% 구간 실제 포함 15/18·16/18(이항 95% CI [0.59, 0.96]·[0.65, 0.99]) (`scripts/validate-nowcast.ts`, `scripts/review-checks.ts`) |
| **실전 채점(2026-11-29, KSPO DOME+올림픽홀 합산, 공연 1회)** | 규칙·예측을 공연 전에 커밋하고 5분 수집(132회, 재시도 0, 00:55~01:02 7분 공백 1곳) 뒤 고정 규칙으로 채점. 3시간 총 출차 실측 1,713대: 나우캐스트 오차 **96대** vs 평균 곡선 681대 · 기존 모델 565대. 10분 MAE: 나우캐스트 68.2 · 평균 77.6 · **사전 고정 곡선 80.1(평균보다 나쁨)**. 사전 곡선은 90% 완료 시각 오차 100분(평균 25분), 피크 구간 빗나감, 공연 중 최대 재차 실측 3,167대가 예측 90% 상단(3,040대) 밖. 한 번의 결과라 유의성 판단 불가 (`scripts/score-live.ts`) |
| 대조 실험·누출 | 음성 대조(입력 섞기)는 개선 없음(통과). 양성 대조는 원 계획의 ①이 **실패**했고, 추가한 ②는 큰 효과만 검출할 수 있음을 보일 뿐입니다. 계획한 누출 점검 6개는 통과했지만, 검토에서 **계획 밖 누출 경로 3개**가 나왔습니다(종료 시각·표본·규모 라벨이 결과에서 정해짐 — [검토 기록](docs/review-log.md)) |
| 같은 투어 첫날 재사용 | 2일 차 이후 16건에서 첫날 곡선 재사용(T 오차 299.9)이 기존 모델(212.8)보다 나쁨 — 유의하지 않음 ([docs/tour-day1.md](docs/tour-day1.md)) |
| 고점유일(하루 중 공원 전체 재차 ≥ 1,766대, 사전 정보) | 학습일의 78%가 해당해 '만차'가 아닙니다. 사전 정보 모델은 홀드아웃 61일에서 Brier 0.232 vs 행사일 평균 0.244 → **유의하지 않음**. 그래서 화면에는 모델 확률 대신 기준 비율만 보여 줍니다 (`scripts/validate-ops.ts`) |

**한계**: 행사 표본과 종료 시각은 출차 급증(결과)으로 정했고, 규모 라벨에는 실제 관객 수가 섞여 있어 사전 모델과 기존 기준이 실제보다 좋게 보일 수 있습니다. 홀드아웃 18건 중 13건이 10월(추석 연휴 포함)이고 9월 행사는 없습니다. 사전 정보만 쓰는 곡선 모델이 기준 모델(행사일 평균 곡선)보다 낫다고 **통계적으로 말할 수 없습니다**(홀드아웃 행사 18건, 차이의 95% 신뢰구간이 0을 포함). 직전 공연 곡선을 그대로 쓰는 단순한 방법보다는 유의하게 낫습니다. 실시간 보정은 0.05에서만 유의하고 홀드아웃이 18건뿐입니다. 또 실시간 API와 2025 원본의 세 구역 재차가 같은 수준인지는 확인하지 못했습니다. 자세한 표는 [docs/model-validation.md](docs/model-validation.md)에 있습니다.
- 실제 관객 수와 공연별 종료 시각이 기록에 없습니다.
- 가을·겨울 원본이 잘려 학습할 행사가 적습니다.

그래서 화면에 '보통(중앙값)'과 '혼잡 시(90%)'를 함께 보여 주고, 예측 근거(비슷한 공연 수, 가정값)도 숨기지 않습니다. 지하철 쪽 '역까지 걷기'는 TMAP 보행자 경로입니다. 역 혼잡·배차 대기는 **가정값**입니다 — 서울시 시간대별 승하차가 월 합계라 행사일을 나눌 수 없었습니다.

## AI 도우미 정확도

**AI 도우미 정확도**: 외부에서 쓴 문항으로는 **holdout-2**, 표본이 가장 큰 세트는 **holdout-3**(문항을 이 저장소 코드를 본 Claude Code 가 작성)이에요. 정답률 옆 괄호는 윌슨 95% 신뢰구간이에요.

| 세트 | 언제·무엇을 본 뒤 썼나 | 함정 제외 정답 | 함정 '없다/모른다' |
|---|---|---|---|
| holdout-3 (2026-12-01, 60문항) | 계획·문항·정답 기준을 먼저 커밋하고 배포와 같은 라우팅으로 한 번만 실행. 문항은 저장소 코드를 본 Claude Code 가 작성 — 외부 작성 아님. 결과를 본 뒤 아무것도 고치지 않음 | 41/47 (87%, [74.8, 94.0]) | 13/13 |
| **holdout-2 (외부 문항)** | holdout-1을 보고 기능 결함을 고친 **뒤**, 외부에서 쓴 24문항(실행 전 함정 재분류 4·제외 3)으로 한 번만 실행 | **12/13** (92%, [66.7, 98.6]) | 8/8 |
| holdout-1 (수정 전) | 규칙 경로를 개발용 세트로 고친 뒤, 규칙 코드를 보지 않은 에이전트가 쓴 20문항(실행 전 제외 3)으로 한 번 실행. 이 결과를 보고 챗봇을 고쳤다 | 8/13 (62%, [35.5, 82.3]) | 4/4 |
| 개발용 세트 | 규칙 경로를 고칠 때 쓴 40문항. 성적이 문항에 맞춰져 있다 | 35/35 (100%, [90.1, 100]) | 5/5 |

- holdout-2: 출처 표시 19/21, 질문 언어로 답한 비율 19/21(자동 판정), 지어낸 수치 0건이에요. 판정기는 12시간제 시각·천 단위 구분·날짜 표기를 처음부터 허용했어요.
- 최종 코드(2026-12-01)로 같은 문항·판정기·라우팅을 다시 돌린 결과는 holdout-2 12/13 · 함정 8/8, holdout-1 12/13 · 4/4, 개발용 33/35 · 5/5예요. 이 수치는 holdout 답을 본 뒤 챗봇을 고친 다음의 것이라 '처음 보는 문항' 측정이 아니에요. 도구 응답이 의도 없이 바뀌지 않았는지는 골든 파일로 확인해요(`npm run golden:check`, 도구 16종 75건 + 배포 MCP 3건). 재실행 기록과 문항별 변화 이유, 판정 메모는 [부록](docs/appendix-evidence.md#3-ai-도우미-재실행-기록과-판정-메모)에 있어요.
- 구어체·오타·속어 30문항 점검([docs/chat-dev-casual.md](docs/chat-dev-casual.md))은 **개발용 점검이며 평가가 아니라** 위 표와 결과 표에 넣지 않았어요(개선 전후 기대 도구 호출 29/30 → 30/30).
- holdout-1과 개발용 세트의 자세한 결과: [docs/chat-eval-holdout.md](docs/chat-eval-holdout.md) · [docs/chat-eval.md](docs/chat-eval.md).

## 알려진 한계

- LLM 표현은 실행마다 조금씩 달라요. 공연 제목·품명처럼 한국어뿐인 데이터는 원문으로 보여요.
- 실시간 주차 집계는 같은 시간 2025 입출차 기록보다 약 750 ~ 950대 많아(장기 주차로 추정), 심야·이른 아침은 혼잡 단계를 내지 않고 낮에는 추정분을 뺀 대수로 매겨요 — [운영](#운영).
- 지도의 OSM 폴백 경로는 TMAP 저장본 거리와 10% 넘게 다른 쌍이 있어요([docs/osm-routes.md](docs/osm-routes.md)).
- 첫 요청은 콜드 스타트로 0.5~0.9초 걸릴 수 있고, 외부 API 가 2.5초 안에 응답하지 않으면 저장본을 보여 줘요.
- 배포 환경에 `TMAP_APP_KEY` 가 없으면 지도는 'OSM 기준 경로'만 보여요. TMAP 상세 단계 안내는 한국어에서만 나와요.
- TMAP 경로 저장본은 약관을 고려해 공개 저장소에서 빼고 배포 환경에만 둬요(이전 커밋 기록에는 남아 있고, 사전 고정 기록 보존을 위해 기록은 다시 쓰지 않았어요).

## 실제 데이터로 도는지 확인하기

키가 없거나 API가 응답하지 않으면 앱은 **저장 파일 → 샘플** 순서로 대신 동작합니다. 그럴 때도 숨기지 않고 바로 확인할 수 있습니다.

1. **배포 사이트는 실제 키로 동작합니다**: https://opmate.vercel.app 에 한국체육산업개발·KOPIS·기상청·서울시 키를 넣어 두었습니다.
2. **데이터별 지금 상태**: [/developers](https://opmate.vercel.app/developers)의 데이터 표는 요청 시점에 서버에서 확인한 상태(실시간 / 저장본 / 예시)를 보여 줍니다. 운영자 대시보드의 '데이터 품질 리포트'는 같은 정보에 응답 시간과 품질 문제를 더해 보여 줍니다.
3. **화면마다 출처 표시**: 모든 화면 맨 아래 '데이터 출처'에 쓰인 데이터와 상태 점(초록 = 실시간, 남색 = 저장본, 주황 = 예시)이 나옵니다.
4. **실제 호출 점검 기록**: [DATA_STATUS.md](DATA_STATUS.md)는 `scripts/check-apis.ts`가 실제로 호출한 결과입니다. 키 값은 기록하지 않습니다.
5. **검증 표 재현(깨끗한 클론)**: `git clone … && npm ci && npm run validate:all` — 원본 대신 집계본 [data/validation](data/validation/README.md)(이용허락범위 제한 없음)으로 모든 검증 표를 다시 만듭니다. CI도 매번 같은 명령으로 다시 만들어 커밋된 결과와 대조합니다.

한국체육산업개발 데이터 중 실시간이 아닌 7종과 이유(2026-12-01 점검, [DATA_STATUS.md](DATA_STATUS.md)):

| 상태 | 개수 | 데이터 | 이유 |
|---|---|---|---|
| 저장 파일 | 3 | 연계 데이터, 입출차(2024-07), 생태 사진 | 원래 파일 데이터이거나, 호출 제한(5초당 1회) 때문에 미리 수집 |
| 행 수 초과 → 파일 | 3 | 수영·분당·일산 강좌 | 실시간 응답 상한(5,000행)보다 많음(8천~1만 8천 행) |
| 응답 형식 이상 → 샘플 | 1 | 운영현황 | 응답에 수치 없이 항목명만 옴. 데이터 문제로 보고함 |

목록에서 뺀 3종과, 실시간으로 받지만 옛 글이라 화면에서 뺀 것은 [부록](docs/appendix-evidence.md#5-목록에서-뺀-데이터와-화면에서-뺀-것)에 있습니다.

## 아키텍처

```mermaid
flowchart LR
  subgraph Sources[공공데이터]
    DG[data.go.kr 파일데이터·odcloud<br/>전국주차장정보표준데이터]
    KC[문화데이터광장 api.kcisa.kr<br/>LINK형 API]
    KS[한국체육산업개발<br/>실시간 주차 API]
    EXT[KOPIS · 기상청 · 국민체육진흥공단<br/>서울시 도시데이터·지하철·공영주차장·엘리베이터·리프트<br/>Open-Meteo 폴백]
    SK[SK오픈API TMAP<br/>장소·보행자·대중교통]
  end
  subgraph Offline[오프라인 파이프라인 scripts/ · GitHub Actions 월 1회]
    F1[fetch-filedata · process-raw<br/>process-parking-files]
    F2[fetch-kcisa 입출차 2,411,225건<br/>fetch-kopis-history] --> M1[build-exit-model<br/>설명 가능한 통계 모델]
    S1[snapshot-live<br/>실시간 API 저장본]
    V1[build-venue-access<br/>역→공연장 경로·대중교통]
  end
  DG --> F1
  KC --> F2
  SK --> V1
  F1 --> PJ[(data/processed/*.json)]
  M1 --> PJ
  S1 --> PJ
  V1 --> PJ
  FX[(data/fixtures<br/>키 없을 때 샘플)]
  subgraph App[Next.js 16 on Vercel]
    AD[lib/data/adapters<br/>live → 저장본 → 샘플<br/>+ 출처 메타]
    TL[lib/tools<br/>도구 16종]
    AD --> TL
    TL --> MCP[/api/mcp<br/>MCP 서버/]
    TL --> CHAT[/api/chat<br/>Claude tool use<br/>+ 규칙 기반 폴백/]
    TL --> UI[화면: 홈·내 공연·출차·캘린더·좌석 시야<br/>유실물·생활체육·운영자·개발자]
  end
  KC --> AD
  KS --> AD
  EXT --> AD
  PJ --> AD
  FX --> AD
  MCP --> AGENTS[외부 AI 에이전트<br/>Claude · ChatGPT 등]
  CHAT --> USERS[관람객·시민·주민]
  UI --> USERS
  UI --> OPS[운영자]
```

핵심 설계
- **어댑터 1개 = 데이터셋 1개** (`lib/data/adapters/<key>.ts`). 모든 결과에 `source {dataset, provider, url, fetchedAt, mode}`가 붙고, 화면·챗봇·MCP 응답에서 출처로 보여 줍니다.
- **저장본 먼저, 실시간은 뒤에서**: 느린 API(유실물·생활체육·공지 등)는 저장본을 바로 보여 주고, 응답을 보낸 뒤 새로 받습니다. 첫 로딩이 15~25초에서 0.1초 안으로 줄었습니다.
- **한도가 작은 API는 미리 계산**: 공연장 좌표, 역→공연장 도보 경로(계단 없는 경로 포함), 주요 목적지 대중교통은 스크립트가 저장본에 없는 것만, 정해 둔 횟수만큼 불러 저장합니다. 사이트는 그 파일만 읽습니다.
- **도구 레이어는 한 번만 구현**: `lib/tools`의 도구를 MCP 서버, 챗봇(Claude tool use), REST(`/api/tools/<name>`), 화면이 함께 씁니다.
- **필드명을 추측하지 않음**: 상세페이지 명세, 실제 CSV 헤더, 실제 API 응답으로 확인한 필드만 씁니다. 확인한 결과는 [docs/datasets](docs/datasets)에 정리했습니다.
- **개인정보 가리기**: 유실물 공고·공지의 전화번호·이메일·주민번호·카드번호·이름을 가립니다(`lib/data/mask.ts`, 테스트 있음).

## 실행

```bash
npm install
cp .env.example .env.local        # 키는 없어도 됩니다(저장본·샘플로 동작)
npm run dev                        # http://localhost:3000
npm test                           # 단위 테스트(vitest, 2026-12-01 기준 254개)
npm run validate:all               # 모든 검증 표 다시 만들기(원본이 없으면 data/validation 집계본 사용)
npx tsx scripts/check-numbers.ts   # README·문서 수치가 검증 출력과 같은지 확인(CI에서도 실행)
npm run golden:check               # 도구 16종 응답이 측정 시점(golden)과 글자 하나 다르지 않은지
BASE_URL=http://localhost:3101 npx tsx --env-file=.env scripts/a11y.ts         # 접근성 전수 점검 → docs/a11y-report.md
npm run lint && npm run typecheck
```

화면·MCP·날짜 점검 명령과 데이터 파이프라인(수동 갱신 절차)은 [부록](docs/appendix-evidence.md#6-데이터-파이프라인과-점검-명령)에 있습니다.

## 기술 스택

Next.js 16(App Router) + TypeScript + Tailwind CSS 4, next-intl, three.js(좌석 시야), Recharts, @modelcontextprotocol/sdk, @anthropic-ai/sdk, vitest, Playwright, axe-core.

SPEC 대비 변경과 그 이유는 [부록](docs/appendix-evidence.md#2-spec-대비-변경)에 있습니다.

## 접근성·공익성

- **디자인**: 접근성 규칙은 KRDS(Korea Design System, 공공누리 제1유형 — 출처 표기) 기반이고, 서체는 오픈 라이선스 Pretendard(SIL OFL 1.1, 셀프 호스팅)예요. 색·글자 토큰은 [docs/design-tokens.md](docs/design-tokens.md)에 있고, 정부 공식 사이트가 아닌 **비공식 시연 서비스**예요.
- 4개 언어를 지원합니다.
- 웹사이트형 레이아웃이고, 좁은 화면에서는 아래 탭으로 바뀝니다.
- 글자 크게·다크 모드·고대비를 켜고 끌 수 있습니다.
- 본문 바로가기와 키보드 포커스 표시가 있습니다.
- 페이지마다 탭 제목이 다릅니다.
- 차트는 표로 바꿔 볼 수 있습니다.
- 색만으로 정보를 전달하지 않습니다(라벨·범례를 함께 표시).
- **교통약자 안내**:
  - 역 엘리베이터·리프트에서 공연장까지 계단 없이 가는 길
  - ♿ 장애인 전용 주차구역이 있는 공영주차장만 골라 보기
- axe-core(WCAG 2.1 A/AA) 전수 점검 **216건**(모든 화면 × ko·en, 주요 화면 × ja·zh, 라이트·다크·고대비·글자 크게, 공연 선택 시트·지도 패널·주차 저장 창·대중교통 창·공영주차장 창이 열린 상태 포함 — 열리는 창은 그날 주차 상태에 따라 달라 건수가 조금 변합니다)에서 **위반 0건**입니다([docs/a11y-report.md](docs/a11y-report.md), `scripts/a11y.ts`). 키보드만으로 공연 선택 시트, 여정 타임라인의 경로 전환, 주차 위치 저장을 끝까지 조작하는 흐름도 같은 점검에서 확인합니다. 첫 전수 점검에서 나온 위반 51건(지도 컨테이너 역할, 다크·고대비 모드 대비)은 모두 고쳤습니다.

## 라이선스

- **코드**: MIT ([LICENSE](LICENSE)).
- **데이터**: 코드 라이선스가 데이터에는 적용되지 않습니다. 데이터는 각 출처의 이용허락을 따릅니다(2026-12-01 공공데이터포털·서울 열린데이터광장 상세의 표기를 하나씩 읽어 대조, [docs/dataset-titles.md](docs/dataset-titles.md)).

  | 출처 | 이용허락(출처 표기 그대로) |
  |---|---|
  | 한국체육산업개발 37종 | 36종 "이용허락범위 제한 없음" · 올림픽공원 공연정보는 "공공저작물 : 출처표시 (제 1유형), 제3자 권리 포함" |
  | 한국문화정보원 외_공연정보(통합)(문화데이터광장, 11개 기관 공동 제공) | 상세 페이지에 이용허락 표기 없음(2026-12-01 확인) |
  | 기상청 단기예보 조회서비스 | 공공저작물 : 출처표시 (제 1유형), 제3자 권리 포함 |
  | 국민체육진흥공단 편의시설·전국체육시설, 서울시 공영주차장·지하철 도착정보 | 이용허락범위 제한 없음 |
  | 서울시 실시간 도시데이터 | 별도 이용조건(데이터 설명 내 유의사항) |
  | KOPIS 공연예술통합전산망 | 오픈API 이용 조건(출처 표기) |
  | OpenStreetMap 기여자 | ODbL 1.0 — 지도 타일, 보행로로 계산한 경로 파일(`data/processed/venue-routes.geojson`) |
  | Open-Meteo | CC BY 4.0 |
  | SK오픈API(TMAP) | 서비스 약관 — 응답 저장본은 공개 저장소에 두지 않음 |

- 서체 Pretendard(SIL OFL 1.1), 접근성 규칙 KRDS(공공누리 제1유형).

## 문서

- [DATA_STATUS.md](DATA_STATUS.md): 활용 데이터 개수와 상태(실제 호출 점검)
- [docs/dataset-titles.md](docs/dataset-titles.md): 데이터 이름(포털 등록 제목)·이용허락 대조 표
- [docs/final-fix-2026-12-01.md](docs/final-fix-2026-12-01.md): 최종 수정 라운드 기록(F-01 ~ F-24)
- [docs/datasets/](docs/datasets): 데이터셋별로 확인한 필드·매핑·품질 이슈
- [docs/model.md](docs/model.md) · [docs/model-results.md](docs/model-results.md): 출차 예측 방법·가정·검증
- [docs/data-feedback.md](docs/data-feedback.md): 발견한 데이터 문제와 추가 개방 요청
- [docs/data-request-inout2025.md](docs/data-request-inout2025.md): 잘린 입출차 원본 재제공 요청서
- [docs/ops-plan.md](docs/ops-plan.md): 2028년까지 운영 계획(무료 호스팅, LLM 비용 상한, 자동 갱신, 폴백)
- [docs/decisions.md](docs/decisions.md): 설계 결정 근거
- [docs/appendix-evidence.md](docs/appendix-evidence.md): 검증 단서 — 결정 번호 색인, SPEC 대비 변경, AI 도우미 재실행 기록, 옮긴 세부 기록·명령
- [docs/a11y-report.md](docs/a11y-report.md): 접근성 자동 점검 결과

---

<sub>비공식 시연 서비스입니다. 데이터 출처: 한국체육산업개발(주) 공공데이터(공공데이터포털·문화데이터광장), 한국문화정보원 외 공연정보(통합), KOPIS, 기상청, 국민체육진흥공단, 서울특별시, 송파구·강동구, SK오픈API(TMAP), Open-Meteo.</sub>
