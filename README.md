<div align="center">

<img src="public/icons/icon-512.png" width="96" alt="올팍메이트 로고: O와 P가 땅 위에 나란히 선 두 그루 나무" />

# 올팍메이트

**공연 보러 온 관객 · 산책하는 시민 · 근처 주민 · 공원 운영자**<br />
올림픽공원 공공데이터를 한데 모아, 공연 날 오는 길·주차·출차부터 내 좌석 시야·산책·생활체육까지 묻고 바로 답을 받는 웹 서비스

[서비스 바로 쓰기](https://opmate.vercel.app) · [40초 시연](#시연) · [출차 예측은 이렇게 검증했어요](#출차-모델-정확도) · [데이터가 실제로 도는지 확인하기](#실제-데이터로-도는지-확인하기) · [MCP로 데이터 쓰기](#mcp-서버)

[![검증 (린트·타입·테스트)](https://github.com/HwangJuseok/OlPark_Mate/actions/workflows/ci.yml/badge.svg)](https://github.com/HwangJuseok/OlPark_Mate/actions/workflows/ci.yml)
[![데이터 월간 갱신](https://github.com/HwangJuseok/OlPark_Mate/actions/workflows/refresh-data.yml/badge.svg)](https://github.com/HwangJuseok/OlPark_Mate/actions/workflows/refresh-data.yml)
![접근성 WCAG 2.1 AA 위반 0](https://img.shields.io/badge/%EC%A0%91%EA%B7%BC%EC%84%B1%20WCAG%202.1%20AA-%EC%9C%84%EB%B0%98%200%EA%B1%B4-2ea44f)
![4개 언어](https://img.shields.io/badge/%EC%96%B8%EC%96%B4-ko%20%C2%B7%20en%20%C2%B7%20ja%20%C2%B7%20zh-0c8541)

2026 한국체육산업개발(주) 공공데이터 활용 경진대회 응모작

<table>
  <tr>
    <td align="center"><img src="screenshots/mobile/1-home.png" width="200" alt="홈: '공연 보러 가요' 한 가지 행동과 오늘 요약" /></td>
    <td align="center"><img src="screenshots/mobile/5-journey.png" width="200" alt="내 공연 여정: 역에서 공연장까지 지도, 입장, 좌석, 공연 후" /></td>
    <td align="center"><img src="screenshots/mobile/3-seats.png" width="200" alt="좌석 시야 3D" /></td>
    <td align="center"><img src="screenshots/mobile/4-chat.png" width="200" alt="AI 도우미" /></td>
  </tr>
  <tr>
    <td align="center"><sub>홈 — 공연 보러 가요 · 오늘 요약</sub></td>
    <td align="center"><sub>내 공연 여정 · 역에서 가는 길 지도</sub></td>
    <td align="center"><sub>내 좌석에서 본 무대</sub></td>
    <td align="center"><sub>AI 도우미</sub></td>
  </tr>
</table>

</div>

---

## 문제와 결과

**한국체육산업개발 데이터 37종을 하나의 엔진으로 묶어, 4개 언어 AI 도우미와 MCP로 사람과 AI 에이전트 모두에게 개방했습니다.**

- **문제**: 2025년 올림픽공원에서 공연 등으로 저녁 출차가 몰린 날이 **95일**이었고, 공연이 끝난 뒤 초과 출차의 90%가 빠지기까지 **중앙값 90분**이 걸렸습니다(`scripts/validate-exit-model.ts`, 입출차 학습 2,259,594건). 외국인 관람객은 한국어 공지·안내만으로는 주차·귀가·접근성 정보를 찾기 어렵습니다.
- **결과 ① 사람에게**: 4개 언어 AI 도우미를 수정에 쓰지 않은 새 평가 세트 **holdout-2**로 쟀습니다. 외부에서 작성한 24문항을 그대로 썼고, 정답은 저장본에서만 정했으며, 계획을 먼저 커밋한 뒤 배포와 같은 라우팅으로 한 번만 돌렸어요. 결과는 정답 12/13(92%, 윌슨 95% CI [66.7, 98.6]%), 함정 8/8에서 '없다/모른다', 지어낸 수치 0건입니다. 표본이 작아 신뢰구간이 넓습니다([holdout-2 결과](docs/chat-eval-holdout2.md)).
- **결과 ② AI 에이전트에게**: 같은 도구 16종을 MCP로 열어, 앱 코드 없이 공식 MCP 클라이언트와 Claude 데스크톱이 계단 없는 길·출차 시점·유실물 질문에 우리 데이터로 답했습니다([시연 기록](docs/mcp-demo.md)).
- **결과 ③ 운영에**: 공연 시작 30분 뒤(정확히는 종료 100분 전) 실시간 주차로 보정하는 나우캐스트는, 사전 등록한 분석에서 공연 후 3시간 총 출차량 오차를 평균 곡선보다 32% 줄였습니다(320.3 대 473.3대, 차이 95% CI [29.0, 279.1], Holm p=0.031). 연속 공연 묶음 단위로 보수적으로 재분석하면 확정되지 않았습니다(p=0.065). 11/29 실전 채점(KSPO DOME+올림픽홀 합산, 공연 1회)에서는 3시간 총 출차 실측 1,713대에 나우캐스트 오차 **96대**, 평균 곡선 681대였습니다. 반면 사전 고정 곡선은 10분 MAE 80.1 vs 평균 75.7로 평균보다 나빴습니다. 한 번의 결과라 일반화 근거로 쓰지 않습니다([채점 결과](docs/live-scoring/2026-11-29-result.md) · [검증 종합](docs/model-validation.md) · [사후 분석](docs/review-checks.md) · [검토 기록](docs/review-log.md)).

**기관에 주는 것**: 데이터 문제 12종(행 수 상한 3 · 요청 인자 부재·응답 과대 2 · 값 없음 3 · 원본 절단 1 · 날짜·갱신 2 · 보관 위치 비구조화 1)을 재현 가능한 근거와 함께 정리했습니다(재제공 요청서 포함, [docs/data-feedback.md](docs/data-feedback.md)). 운영자 대시보드에서는 공연 전날 만차 예상 시각·임시주차장 필요 시각·안내 인력 배치(시간대·인원)를 한 화면에서 정합니다. **대형 공연장 공연이 ±60분 안에 겹치면 경고**합니다. 경고에는 공연 목록, 좌석 합, 임시주차장 개방 시각과 안내 인력이 들어갑니다. 개방 시각과 인력은 운영자가 화면에서 정하는 규칙(기본값 예시)으로 계산하고, 그 규칙을 함께 보여 줍니다([docs/ops-rules.md](docs/ops-rules.md)). 2026-11-29 KSPO DOME과 올림픽홀이 17:00에 겹친 날이 그 예이고, 좌석 합은 17,452석입니다. 공연이 시작되면 실시간 보정 출차량(80% 구간)을 함께 냅니다.

## 시연

<div align="center">
<img src="screenshots/demo.gif" width="300" alt="시연: 오늘 요약 → 근처 공영주차장 → 내 공연 저장 → 출차 예보 → 내 좌석 시야 → AI 도우미 → 생활체육 공지" />
<br /><sub>오늘 요약 → 근처 공영주차장 → '내 공연' 저장(역에서 가는 길) → 출차 예보 → 내 좌석에서 본 무대 → AI 도우미 → 생활체육 공지 (약 40초, <code>scripts/demo-gif.ts</code>로 자동 녹화)</sub>
</div>

## 무엇을 하나요

한국체육산업개발 데이터 37종을 하나의 엔진으로 묶어, 사람은 4개 언어 웹앱(PWA, 홈 화면에 설치 가능)으로, AI 에이전트는 MCP 서버로 같은 도구를 씁니다.

1. **외국인 관객을 위한 4개 언어 AI 도우미 + MCP 개방** — 공연·주차·귀가·역에서 가는 길(♿ 계단 없는 길)·유실물·날씨를 물으면 공공데이터 도구로 답하고 출처를 붙입니다. 같은 도구 16종을 MCP로 열어 Claude·ChatGPT 같은 외부 AI도 그대로 씁니다.
2. **내 공연 여정과 역→공연장 지도** — 홈에서 공연을 고르면 '도착(역에서 가는 길 지도 · 주차) → 입장 게이트(♿ 계단 없는 길) → 내 좌석 → 공연 후(출차·귀가)' 네 단계 타임라인이 떠요. 지도는 TMAP 보행자 경로를 그 자리에서 받아 OpenStreetMap 지도 위에 그리고(저장하지 않음), 못 받으면 OSM 보행로로 계산한 경로를 "OSM 기준"으로 보여요. 출발 역은 공원 둘레 5개 역(올림픽공원 5·9호선 · 한성백제 9호선 · 몽촌토성 8호선 · 둔촌오륜 9호선 · 방이 5호선) 가운데 걷는 시간 순 칩에서 고르고, '계단 없는 길로 안내' 스위치를 켜면 엘리베이터·리프트에서 출발하는 길로 바뀌어요. 일반 길은 실선, 계단 없는 길은 굵은 점선으로 구분하고 엘리베이터·리프트 위치를 함께 표시해요. 주차 위치 메모는 이 브라우저에만 저장돼요.
3. **공연일 출차 예보** — 2025 입출차 2,259,594건으로 "지금 출발 vs 25분 뒤" 대기시간을 비교하고 차와 지하철 중 귀가 방법을 추천합니다. 대기는 공연장을 나선 뒤 차까지 걸어(10분 가정) **출구에 닿는 시각 기준**으로 계산합니다. 사전 예측은 행사일 평균 곡선과 통계적으로 같은 수준이라, 보통/혼잡 시 범위와 근거(비슷한 행사 수)를 함께 보여 줍니다. 공연 시작 +30분부터는 실시간 주차 대수로 보정한 출차량을 더합니다([출차 모델 정확도](#출차-모델-정확도)). 붐비면 근처 공영주차장(22곳, ♿ 거르기)을 권합니다.
4. **운영자 대시보드** — 행사일 수요 예보(만차 예상, 안내 인력·임시주차장 제안), **공연 겹침 경고**, 공연 중 실시간 보정 출차량, 운영현황 추이, 사후 리포트, 데이터 품질 리포트.

<details>
<summary><b>그 밖의 기능</b> (내 공연·좌석 시야·붐빔 캘린더·유실물·생활체육 등 전체 표)</summary>

| | 기능 | 쓰는 데이터 |
|---|---|---|
| ⭐ | **내 공연** — 공연 상세에서 보러 가는 날(휴연일 제외)을 골라 저장하면 홈 맨 위에 그 공연 카드가 뜹니다. 그날 시작·종료 예상 시각과 **역에서 가는 길**(가까운 역별 도보 시간, ♿ 엘리베이터·리프트에서 계단 없이 가는 길, 카카오맵 길 보기)을 보여 주고, 출차 예보·내 좌석 시야로 바로 갑니다. 휴대폰 캘린더에 추가(.ics, 2시간 전 알림)도 됩니다. 서버에 저장하지 않고 이 브라우저에만 둡니다 | KOPIS 요일별 시작 시각·러닝타임, TMAP 보행자 경로, 서울시 지하철 엘리베이터·출입구 리프트 위치 |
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
  - **한국체육산업개발 37종**: 실시간 30 · 저장 파일 3 · 행 수 초과→파일 3 · 응답 형식 이상→샘플 1(2026-12-01 점검). 값을 받을 수 없던 3종(테니스장 예약현황 · 스포츠센터 월회원 이용현황 · 공연 포스터 정보)은 목록에서 뺐습니다([D-082](docs/decisions.md)). 11개 기관이 함께 제공하는 '한국문화정보원 외_공연정보(통합)'은 한국체육산업개발 데이터로 세지 않고 아래 다른 기관 데이터로 옮겼습니다([D-083](docs/decisions.md)). 실제 호출 점검 결과는 [DATA_STATUS.md](DATA_STATUS.md)에 있습니다.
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

  - **SK오픈API는 무료 한도가 작습니다.** 그래서 챗봇·도구는 `scripts/build-venue-access.ts`로 만든 저장본만 읽습니다([D-049](docs/decisions.md)·[D-051](docs/decisions.md)). 이 저장본은 약관을 고려해 공개 저장소에 두지 않고 배포 환경에만 둡니다([D-072](docs/decisions.md)).

## 화면

웹사이트 폭(1280px) 기준입니다. 넓은 화면은 위쪽 메뉴, 좁은 화면(휴대폰)은 아래 탭으로 바뀝니다.

| 홈 | AI 도우미 | 출차 예보 |
|---|---|---|
| ![홈](screenshots/ko/01-home.png) | ![AI 도우미](screenshots/ko/02-chat.png) | ![출차 예보](screenshots/ko/03-exit.png) |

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

**데이터에서 찾은 큰 문제 3가지**(모두 제공 기관에 알릴 내용으로 정리)
1. **2025 입출차 원본 절단**: 8·9·11·12월이 정확히 **65,534행**에서 끊겼습니다. 8·9월은 한 달 내내 하루 약 2,200건(평소 약 9,600건의 23%)만 남았고, 11·12월은 1~7일만 있으며, 7·8·9월은 말일 기록이 없습니다(`scripts/inout2025-profile.ts`). 그래서 하루 입차가 중앙값의 40% 미만인 **131일**을 빼고 완전한 날만 학습했습니다 → 재제공 요청서 [docs/data-request-inout2025.md](docs/data-request-inout2025.md).
2. **운영현황 API에 수치가 없음**: 응답에 항목명만 있고 값이 비어 있어 예시 데이터로 대신합니다(스포츠센터 월회원 이용현황은 2015 백서 목차 31,968건뿐이라 활용 데이터에서 뺐습니다).
3. **공지 날짜가 일괄 적재일**: 분당 스포츠센터 공지 50건이 모두 2023-01-05 같은 적재 날짜라 옛 글이 최신처럼 보입니다 → 제목에 적힌 연도로 걸러 냅니다(`lib/data/freshness.ts`).

## 출차 모델 정확도

[docs/model-results.md](docs/model-results.md)의 요약입니다. 좋은 점과 한계를 함께 적었습니다.

| 항목 | 값 |
|---|---|
| 학습 데이터 | 2025년 실제 입출차 기록 **2,259,594건**(수집 원본 2,411,225건에서 잘린 131일을 뺀 학습 건수, 문화데이터광장 API로 수집). 저녁 출차 급증으로 행사일 95일을 감지 |
| 공연 정보 | KOPIS 2025 올림픽공원 공연 127건. 감지한 행사일 95일 중 **93일**에 그날 열린 공연장·**좌석 수**(KSPO DOME 15,000 · 핸드볼경기장 5,003 · 올림픽홀 2,452 …)·요일별 시작 시각을 붙임 |
| 제외한 데이터 | 원본이 잘린 131일. 8·9·11·12월이 정확히 65,534행에서 끊겨 있음([D-026](docs/decisions.md), 재제공 요청서 [docs/data-request-inout2025.md](docs/data-request-inout2025.md)) |
| 검증 방법 | 시간 순 홀드아웃(2025-09-13 ~ 12-07, 행사 18건). 학습에 쓰지 않은 뒤쪽 기간으로 평가 |
| 10분당 출차 대수 오차(MAE) | **50.9대**. 기준 a(행사일 평균 곡선) 51.7대 · 기준 b(직전 같은 공연장·요일) 71.6대 · 기준 c(좌석 수 비례) 59.1대 (`scripts/validate-exit-model.ts`) |
| 기준 모델과의 차이(행사 단위 부트스트랩 4,000회, Holm 보정) | 평균 곡선 대비 **0.7대, 95% CI [-8.0, 9.4] — 유의하지 않음**(Holm p=0.866) · 직전 같은 공연장·요일 대비 20.7대 [5.9, 35.7] 유의(Holm p=0.024) · 좌석 비례 대비 8.2대 [0.9, 15.7] Holm p=0.05(경계, 0.05 미만 아님) |
| 90% 출차 완료 시각 오차 | 채택 16.7분 · 평균 곡선 15분 — **이 지표는 채택 모델이 조금 나쁨**(차이 유의하지 않음) |
| 출차 피크 구간 적중률(±10분) | 채택 44% · 평균 곡선 39% · 좌석 비례 28% (유의한 차이 없음) |
| 외부 검증(2024-07, 15138735) | 같은 방법으로 행사일 6일 감지 → MAE 채택 45.3 · 평균 곡선 54.1 — **표본이 6일뿐이라 우열 판단 불가** |
| 추정값 | 출구 처리량 27.3대/분. 실시간 주차 점유율은 실시간 API와 같은 **세 구역(동2·남2·북2)** 범위로 계산: 2025 세 구역 하루 최대 재차 98분위 **3,073대**를 분모로, 혼잡 42% · 만차 55%(예전에는 공원 전체 기준 3,279대·55%·69%를 세 구역 값에 써서 덜 붐비게 보였음 — [docs/parking-scope.md](docs/parking-scope.md), `scripts/calibrate-parking.ts`). 낮 시간대에는 실시간 대수에서 장기 주차 추정분 868대(2026-11-30 심야 실측에 근거한 추정)를 뺀 대수로 단계를 매기고, 원시 대수와 함께 보여 줌([D-085](docs/decisions.md)) |
| **실시간 보정 나우캐스트**(종료 100분 전 입력) | 사전 고정 분석: 종료 후 3시간 총 출차량 오차 **320.3대 vs 평균 473.3대**, 차이 153.1 [29.0, 279.1], 같은 가설 안 Holm p 0.031. 사후 분석: 연속 공연 8묶음 군집 부트스트랩 p 0.065, 주 가설 5개 전체 Holm p 0.16, 학습 기간 교차검증 개선 5.3% → **확정되지 않음**. 10분 MAE는 49.5 vs 52.3으로 유의하지 않음. 80%·90% 구간 실제 포함 15/18·16/18(이항 95% CI [0.59, 0.96]·[0.65, 0.99]) (`scripts/validate-nowcast.ts`, `scripts/review-checks.ts`) |
| **실전 채점(2026-11-29, KSPO DOME+올림픽홀 합산, 공연 1회)** | 규칙·예측을 공연 전에 커밋하고 5분 수집(132회, 재시도 0, 00:55~01:02 7분 공백 1곳) 뒤 고정 규칙으로 채점. 3시간 총 출차 실측 1,713대: 나우캐스트 오차 **96대** vs 평균 곡선 681대 · 기존 모델 565대. 10분 MAE: 나우캐스트 68.2 · 평균 77.6 · **사전 고정 곡선 80.1(평균보다 나쁨)**. 사전 곡선은 90% 완료 시각 오차 100분(평균 25분), 피크 구간 빗나감, 공연 중 최대 재차 실측 3,167대가 예측 90% 상단(3,040대) 밖. 한 번의 결과라 유의성 판단 불가 (`scripts/score-live.ts`) |
| 대조 실험·누출 | 음성 대조(입력 섞기)는 개선 없음(통과). 양성 대조는 원 계획의 ①이 **실패**했고, 추가한 ②는 큰 효과만 검출할 수 있음을 보일 뿐입니다. 계획한 누출 점검 6개는 통과했지만, 검토에서 **계획 밖 누출 경로 3개**가 나왔습니다(종료 시각·표본·규모 라벨이 결과에서 정해짐 — [검토 기록](docs/review-log.md)) |
| 같은 투어 첫날 재사용 | 2일 차 이후 16건에서 첫날 곡선 재사용(T 오차 299.9)이 기존 모델(212.8)보다 나쁨 — 유의하지 않음 ([docs/tour-day1.md](docs/tour-day1.md)) |
| 고점유일(하루 중 공원 전체 재차 ≥ 1,766대, 사전 정보) | 학습일의 78%가 해당해 '만차'가 아닙니다. 사전 정보 모델은 홀드아웃 61일에서 Brier 0.232 vs 행사일 평균 0.244 → **유의하지 않음**. 그래서 화면에는 모델 확률 대신 기준 비율만 보여 줍니다 (`scripts/validate-ops.ts`) |

**한계**: 행사 표본과 종료 시각은 출차 급증(결과)으로 정했고, 규모 라벨에는 실제 관객 수가 섞여 있어 사전 모델과 기존 기준이 실제보다 좋게 보일 수 있습니다. 홀드아웃 18건 중 13건이 10월(추석 연휴 포함)이고 9월 행사는 없습니다. 사전 정보만 쓰는 곡선 모델이 기준 모델(행사일 평균 곡선)보다 낫다고 **통계적으로 말할 수 없습니다**(홀드아웃 행사 18건, 차이의 95% 신뢰구간이 0을 포함). 직전 공연 곡선을 그대로 쓰는 단순한 방법보다는 유의하게 낫습니다. 실시간 보정은 0.05에서만 유의하고 홀드아웃이 18건뿐입니다. 또 실시간 API와 2025 원본의 세 구역 재차가 같은 수준인지는 확인하지 못했습니다. 자세한 표는 [docs/model-validation.md](docs/model-validation.md)에 있습니다.
- 실제 관객 수와 공연별 종료 시각이 기록에 없습니다.
- 가을·겨울 원본이 잘려 학습할 행사가 적습니다.

그래서 화면에 '보통(중앙값)'과 '혼잡 시(90%)'를 함께 보여 주고, 예측 근거(비슷한 공연 수, 가정값)도 숨기지 않습니다. 지하철 쪽 '역까지 걷기'는 TMAP 보행자 경로입니다. 역 혼잡·배차 대기는 **가정값**입니다 — 서울시 시간대별 승하차가 월 합계라 행사일을 나눌 수 없었습니다([D-057](docs/decisions.md)).

## AI 도우미 정확도

**AI 도우미 정확도**: 대표 수치는 **holdout-2**예요. 정답률 옆 괄호는 윌슨 95% 신뢰구간이에요.

| 세트 | 언제·무엇을 본 뒤 썼나 | 함정 제외 정답 | 함정 '없다/모른다' |
|---|---|---|---|
| **holdout-2 (대표)** | holdout-1을 보고 기능 결함을 고친 **뒤**, 외부에서 쓴 24문항(실행 전 함정 재분류 4·제외 3)으로 한 번만 실행 | **12/13** (92%, [66.7, 98.6]) | 8/8 |
| holdout-1 (수정 전) | 규칙 경로를 개발용 세트로 고친 뒤, 규칙 코드를 보지 않은 에이전트가 쓴 20문항(실행 전 제외 3)으로 한 번 실행. 이 결과를 보고 챗봇을 고쳤다 | 8/13 (62%, [35.5, 82.3]) | 4/4 |
| 개발용 세트 | 규칙 경로를 고칠 때 쓴 40문항. 성적이 문항에 맞춰져 있다 | 35/35 (100%, [90.1, 100]) | 5/5 |
| 데이터 갱신(2026-11-30) 후 재실행 — holdout-2 | 저장본 33개를 새로 받은 뒤 **같은 문항·판정·라우팅**으로 다시 실행. 위 대표 수치는 그대로 두고 따로 기록 | 11/13 (85%, [57.8, 95.7]) | 7/8 |
| 데이터 갱신(2026-11-30) 후 재실행 — holdout-1 | 같은 조건(2026-11-29 라우팅 수정이 반영된 현재 코드) | 11/13 (85%, [57.8, 95.7]) | 4/4 |
| 데이터 갱신(2026-11-30) 후 재실행 — 개발용 세트 | 같은 조건 | 32/35 (91%, [77.6, 97.0]) | 5/5 |
| 챗봇·도구 수정(2026-12-01) 뒤 — holdout-2 | 사용자 확인에서 나온 결함(없는 공연을 얼버무림, 묻지 않은 정정, 본문·카드 불일치, 역 이름 표기, 유실물 안내)을 고친 뒤 **같은 문항·판정·라우팅**으로 실행. 고치는 동안 holdout 답을 보았으므로 '처음 보는 문항' 측정이 아님 | 12/13 (92%, [66.7, 98.6]) | 8/8 |
| 챗봇·도구 수정(2026-12-01) 뒤 — holdout-1 | 같은 조건 | 11/13 (85%, [57.8, 95.7]) | 4/4 |
| 챗봇·도구 수정(2026-12-01) 뒤 — 개발용 세트 | 같은 조건 | 34/35 (97%, [85.5, 99.5]) | 5/5 |

- holdout-2: 출처 표시 19/21, 질문 언어로 답한 비율 19/21(자동 판정), 지어낸 수치 0건이에요. 판정기는 12시간제 시각·천 단위 구분·날짜 표기를 처음부터 허용했어요.
- 판정 메모: 자동 판정 1건은 거짓 양성이었어요. 일본어 공연장 질문을 규칙 경로가 주제 밖으로 거절했는데, 정규식이 정답으로 잡았어요. 다른 1건은 거짓 음성이었어요(답 '4〜17°C'를 놓침). 바로잡아도 정답 수는 같아요. 결과를 본 뒤 고치지 않았어요 — [docs/chat-eval-holdout2.md](docs/chat-eval-holdout2.md).
- 대표 수치(holdout-2 12/13)는 2026-11-29 한 번 실행의 것이고, 그 뒤 챗봇·도구는 2026-12-01 에 한 번 더 고쳤어요(없는 공연은 일정 전체를 찾아 '없다'고 답, 본문과 카드가 같은 목록, 역·안내센터 이름 4개 언어 표, 주차 혼잡 판단 — [D-082](docs/decisions.md)). 고친 뒤의 결과는 위 표 아래 세 줄이고, 고치는 동안의 실행 네 번과 문항별 변화 이유는 [docs/chat-eval-holdout2.md](docs/chat-eval-holdout2.md) 끝 절에 있어요. 도구 응답이 의도 없이 바뀌지 않았는지는 골든 파일로 확인해요(`npm run golden:check`, 도구 16종 75건 + 배포 MCP 3건 — 바꾼 응답은 항목별로 분류해 [docs/final-fix-2026-12-01.md](docs/final-fix-2026-12-01.md)에 기록).
- holdout-1과 개발용 세트의 자세한 결과: [docs/chat-eval-holdout.md](docs/chat-eval-holdout.md) · [docs/chat-eval.md](docs/chat-eval.md).
- 재실행(2026-11-30)에서 달라진 문항의 원인은 문항마다 적었어요([docs/chat-eval-holdout2.md](docs/chat-eval-holdout2.md) 끝 절): 데이터가 새로워져 기대 답이 바뀐 것 2건(유실물 휴대폰 — 31건·2024년 → 55건·2026-09-27), 2026-11-29 라우팅 수정으로 규칙 → LLM 경로로 바뀐 문항의 표현 차이(판정기 거짓 음성: '17시', '安内センター' 오타, 'オリンピックパーク駅') 3건, LLM 거절 문구 차이 2건. 점수를 올리려고 라우팅·문항·판정기를 고치지 않았어요. 재실행 결과 파일은 `eval/chat/**/results-deployed-rerun-2026-11-30.json`, 원래 파일은 그대로예요. 유실물 보관 상태를 고친 뒤(D-080) 최종 점검에서 한 번 더 돌린 결과는 개발용 34/35·함정 4/5, holdout-1 11/13·4/4, holdout-2 11/13·8/8 이에요(`…-audit-2026-11-30.json`, LLM 답 변동과 원인은 각 문서 끝 절).

## 알려진 한계

- AI 도우미는 답마다 도구를 다시 부르지만, LLM 표현은 실행마다 조금씩 달라요. 공연 제목·품명·장소처럼 한국어뿐인 데이터는 번역하지 않고 원문으로 보여요(2026-12-01: 역·안내센터 이름은 4개 언어 표로 고정, FAQ 는 '원문(한국어)' 표시 — [D-082](docs/decisions.md)).
- 실시간 주차 집계는 심야에도 약 1,090대 아래로 잘 내려가지 않아(2026-11-30 01시대 실측), 2025 입출차 기록의 같은 시간 재차(중앙값 약 220대)와 집계 기준이 달라요. 제공 기관 설명(공공데이터포털 '실시간 주차현황' 상세)에 따르면 장기 주차는 종료일이 표기되지 않아 실제 주차 대수가 정확하지 않을 수 있어요. 그래서 심야·이른 아침(평일 21 ~ 8시, 주말·공휴일 22 ~ 9시)에는 대수만 보여 주고 혼잡·만차 단계와 '평소보다 많다/적다'는 내지 않으며(판단 보류), 그 때문에 공영주차장을 권하지도 않아요([D-084](docs/decisions.md), [docs/data-feedback.md](docs/data-feedback.md)). 낮(평일 9 ~ 20시, 주말·공휴일 10 ~ 21시)에도 같은 크기의 차이가 남아(2026-12-01 공연 없는 평일 09시 2,103대 — 2025 평일 9시 중앙값 1,358대), 장기 주차 추정분 약 870대를 뺀 대수로 혼잡 단계를 매기고 원시 대수와 함께 보여 줘요. 추정분은 하룻밤(2026-11-30) 심야 실측에 근거한 추정이라 실제 장기 주차 대수와 다를 수 있어요([D-085](docs/decisions.md), [docs/parking-scope.md](docs/parking-scope.md)).
- 지도의 OSM 폴백 경로는 가장 가까운 출구에서 시작해, 역 대표 좌표 기준인 TMAP 저장본 거리와 10% 넘게 다른 쌍이 있어요([docs/osm-routes.md](docs/osm-routes.md)에 쌍별로 적음).
- 첫 요청은 서버리스 함수 콜드 스타트로 0.5~0.9초 걸릴 수 있어요. 그 뒤 화면 전환은 누르는 순간 진행 표시줄·스켈레톤이 뜨고, 외부 API 는 2.5초 안에 응답하지 않으면 저장본으로 바꿔 보여요([D-073](docs/decisions.md)).
- 배포 환경에 `TMAP_APP_KEY`가 없으면 지도 패널은 실시간 TMAP 경로 대신 OSM 기준 경로만 보여요(그 경우에도 'OSM 기준 경로'라고 표시해요).
- TMAP 경로 결과는 약관을 고려해 공개 저장소에서 제외하고 배포 환경에만 둔다. 이전 커밋 기록에는 남아 있으며, 사전 고정 기록 보존을 위해 기록은 다시 쓰지 않았다. 지도 경로는 실시간 호출로 그리고 저장하지 않는다. (저장본 `data/processed/venueAccess.json`은 배포·CI에서 환경 변수 `VENUE_ACCESS_B64`로 복원하고, 공개 저장소만 받은 경우에는 서울시 역 좌표·엘리베이터·리프트만 든 대체 파일로 동작하며 TMAP 값이 필요한 테스트 1건·골든 비교 10건을 "TMAP 저장본 없음(비공개)"으로 건너뛰어요 — [D-072](docs/decisions.md).)
- 지도의 단계 안내는 TMAP 경로일 때만 한국어 상세 안내가 나오고, 다른 언어·OSM 폴백에서는 출발점 → 경유 길 이름 → 입구 순서만 보여요.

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

**목록에서 뺀 3종**(2026-12-01, [D-082](docs/decisions.md)): 테니스장 예약현황(기관이 따로 발급하는 키를 받을 수 없어 샘플뿐이었음 — 생활체육 테니스장 탭은 전국체육시설 정보의 근처 공공 테니스장을 보여 줌) · 스포츠센터 월회원 이용현황(응답이 2015 백서 목차 31,968건뿐, 회원 수 없음) · 공연 포스터 정보(목록의 링크가 오류 페이지라 연결한 적 없음 — 포스터는 KOPIS에서 받음). 세 건 모두 [기관에 알릴 내용](docs/data-feedback.md)에는 남겨 두었습니다.

**실시간으로 받지만 화면에서 뺀 것**:
- 분당 스포츠센터 공지(2014~2021년 글뿐)
- 평생교육원 강좌(2015년 스케이트 강습뿐)
- 제목에 작년보다 오래된 연도가 적힌 공지(예: "2013년 겨울방학특강")

공지 날짜가 실제 작성일이 아니라 일괄 적재일이라 생긴 문제라, 지금 정보처럼 보이지 않게 빼고 뺐다는 사실을 화면에 적습니다(`lib/data/freshness.ts`). 데이터에서 발견한 문제는 [docs/data-feedback.md](docs/data-feedback.md)에 정리했습니다.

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
- **저장본 먼저, 실시간은 뒤에서**: 느린 API(유실물·생활체육·공지 등)는 저장본을 바로 보여 주고, 응답을 보낸 뒤 새로 받습니다. 첫 로딩이 15~25초에서 0.1초 안으로 줄었습니다([D-039](docs/decisions.md)).
- **한도가 작은 API는 미리 계산**: 공연장 좌표, 역→공연장 도보 경로(계단 없는 경로 포함), 주요 목적지 대중교통은 스크립트가 저장본에 없는 것만, 정해 둔 횟수만큼 불러 저장합니다. 사이트는 그 파일만 읽습니다.
- **도구 레이어는 한 번만 구현**: `lib/tools`의 도구를 MCP 서버, 챗봇(Claude tool use), REST(`/api/tools/<name>`), 화면이 함께 씁니다.
- **필드명을 추측하지 않음**: 상세페이지 명세, 실제 CSV 헤더, 실제 API 응답으로 확인한 필드만 씁니다. 확인한 결과는 [docs/datasets](docs/datasets)에 정리했습니다.
- **개인정보 가리기**: 유실물 공고·공지의 전화번호·이메일·주민번호·카드번호·이름을 가립니다(`lib/data/mask.ts`, 테스트 있음).

## MCP 서버

`https://opmate.vercel.app/api/mcp` (Streamable HTTP, 인증 없음). 연결 방법은 [/developers](https://opmate.vercel.app/developers)에 있습니다.

`get_events` · `get_parking_status` · `predict_exit_wait` · `plan_trip_home` · `get_station_access` · `get_weather` · `get_crowd_calendar` · `search_lost_items` · `search_faq` · `get_notices` · `get_park_news` · `suggest_park_course` · `get_local_sports` · `find_facilities` · `get_ops_forecast` · `get_data_quality_report`

```bash
claude mcp add --transport http olpark https://opmate.vercel.app/api/mcp
```

**외부 AI가 실제로 쓴 기록**([docs/mcp-demo.md](docs/mcp-demo.md), `scripts/mcp-demo.ts`): 앱 코드 없이 공식 MCP 클라이언트로 배포 서버에 접속해, Claude가 MCP 도구만으로 영어 질문 3개에 답했습니다. 그중 하나:

> **Q.** Is there step-free access from the subway to KSPO DOME?<br />
> **도구** `plan_trip_home` → **A.** Yes, there is a step-free route. Take Line 5 or 9 to Olympic Park Station and use the station elevator. From there it's about a 10-minute walk (753 m) to KSPO DOME. *(출처: 한국체육산업개발 데이터, TMAP 보행자 경로)*

**Claude 데스크톱에 커넥터로 연결해 같은 질문을 한 화면**(도구 `get_station_access` 호출):

<img src="screenshots/mcp-desktop.gif" width="560" alt="Claude 데스크톱에서 올팍메이트 MCP 로 계단 없는 길을 묻고 답을 받는 화면" />

## 실행

```bash
npm install
cp .env.example .env.local        # 키는 없어도 됩니다(저장본·샘플로 동작)
npm run dev                        # http://localhost:3000
npm test                           # 단위 테스트(vitest, 2026-12-01 기준 206개)
npm run validate:all               # 모든 검증 표 다시 만들기(원본이 없으면 data/validation 집계본 사용)
npx tsx scripts/check-numbers.ts   # README·문서 수치가 검증 출력과 같은지 확인(CI에서도 실행)
npm run golden:check               # 도구 16종 응답이 측정 시점(golden)과 글자 하나 다르지 않은지
BASE_URL=http://localhost:3101 npx tsx --env-file=.env scripts/a11y.ts         # 접근성 전수 점검 → docs/a11y-report.md
BASE_URL=http://localhost:3101 npx tsx scripts/nav-feedback-check.ts        # 링크를 누른 뒤 200ms 안에 진행 표시줄·스켈레톤이 보이는지(느린 모바일 망 가정)
BASE_URL=http://localhost:3101 npx tsx --env-file=.env scripts/screenshots.ts  # README 스크린샷 재촬영
npx tsx --conditions=react-server scripts/audit-tools.ts && npx tsx --conditions=react-server scripts/audit-dates.ts   # 도구 16종 × 4개 언어 × 경계 인자, '지금'을 10개 시각으로 바꾼 날짜 논리 점검
BASE_URL=http://localhost:3101 npx tsx scripts/audit-mcp.ts            # MCP 규격·스키마·오류 응답·CORS 점검(키보드·오프라인은 audit-keyboard.ts, 챗봇 점검용 질문은 audit-chat.ts)
npm run lint && npm run typecheck
```

데이터 파이프라인
```bash
node scripts/fetch-filedata.mjs                 # data.go.kr 파일데이터 → data/raw
npx tsx scripts/process-raw.ts                  # 정규화 → data/processed (+ 품질 진단)
npx tsx --env-file=.env scripts/process-parking-files.ts --api   # 송파·강동구 주차장(전국주차장 API, 실패하면 CSV)
npx tsx --conditions=react-server --env-file=.env scripts/snapshot-live.ts   # 실시간 API 저장본(장애 시 폴백용)
npx tsx --env-file=.env scripts/build-venue-access.ts   # 역→공연장 도보·엘리베이터(저장본에 없는 것만). 대중교통은 --transit=N (TMAP 하루 10회)
node scripts/ensure-venue-access.mjs --encode data/private/venueAccess.b64   # 위 저장본을 배포 환경 변수 VENUE_ACCESS_B64 값으로(공개 저장소에는 넣지 않음)
npx tsx scripts/fetch-kcisa.ts inout linked     # (키 필요) 입출차 2,411,225건 수집
npx tsx scripts/build-exit-model.ts             # 출차 모델 학습·검증(2025 원본이 없으면 기존 모델을 덮어쓰지 않음)
npx tsx --conditions=react-server --env-file=.env scripts/check-apis.ts && npx tsx scripts/gen-docs.ts   # DATA_STATUS.md, docs/datasets
BASE_URL=http://localhost:3000 npx tsx --env-file=.env scripts/screenshots.ts   # README 스크린샷 + 접근성 점검
BASE_URL=http://localhost:3000 npx tsx scripts/demo-gif.ts                       # 시연 GIF(screenshots/demo.gif)
```

## 운영

- **자동 점검**: push 마다 GitHub Actions(`ci.yml`)가 린트·타입 검사·테스트를 돌립니다.
- **월간 갱신**: 매월 2일 06:00에 도는 갱신 워크플로(`refresh-data.yml`)가 있어 아래를 새로 받고, 바뀐 게 있으면 커밋해서 Vercel이 재배포합니다. 심사 기간에는 제출본을 고정하려고 이 워크플로를 꺼 두고 필요할 때만 수동으로 실행합니다([D-086](docs/decisions.md)).
  - 파일데이터
  - 키가 있는 실시간 데이터 저장본
  - 송파·강동구 주차장(전국주차장 API)
  - 역 엘리베이터·리프트 위치
  - 문서

  출차 모델은 2025 원본이 있을 때만 다시 만듭니다([D-048](docs/decisions.md)). 필요한 키 이름은 워크플로의 `env`에 적혀 있고, GitHub Secrets에 같은 이름으로 등록돼 있습니다.
- **비용**: Vercel Hobby(무료). 챗봇은 단순한 질문을 규칙으로 먼저 답하고, LLM 사용에는 하루 예산 상한이 있습니다([docs/ops-plan.md](docs/ops-plan.md)). SK오픈API는 무료 상품만, 실행 중 호출 없이 씁니다.
- **보안**:
  - 운영자 화면은 `ADMIN_PASSWORD`가 없으면 배포에서 로그인을 막습니다.
  - 매일 도는 갱신 주소는 Vercel Cron만 받습니다.
  - 기본 보안 헤더를 붙입니다.
  - 키 값은 코드·로그·문서·커밋 어디에도 남기지 않습니다.

## 기술 스택

Next.js 16(App Router) + TypeScript + Tailwind CSS 4, next-intl, three.js(좌석 시야), Recharts, @modelcontextprotocol/sdk, @anthropic-ai/sdk, vitest, Playwright, axe-core.

| SPEC 대비 변경 | 이유 |
|---|---|
| Next.js 16, Cache Components 비활성 | 쿠키 기반 다국어와 외부 API 폴백에서 캐싱을 예측할 수 있게 ([D-003](docs/decisions.md)) |
| `KCISA_*` 환경변수 추가 | 한국체육산업개발 LINK형 API가 문화데이터광장 키(API마다 따로)로만 호출됨 ([D-002](docs/decisions.md), [D-043](docs/decisions.md)) |
| Open-Meteo 폴백 추가 | 기상청 키가 없어도 날씨·우천 경고가 동작 ([D-007](docs/decisions.md)) |
| i18n URL 접두어 없음 | SPEC 경로(`/chat`, `/exit` 등) 유지, 언어는 쿠키로 선택 ([D-004](docs/decisions.md)) |
| 출차 모델: 합성 데이터 → 2025 실데이터 | 처음엔 입출차 원본이 키 승인 대상이라 합성 데이터로 시연([D-010](docs/decisions.md)), 키 승인 후 2025년 원본 2,411,225건(잘린 131일 제외 후 학습 2,259,594건)으로 재학습([D-026](docs/decisions.md)) |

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
- axe-core(WCAG 2.1 A/AA) 전수 점검 **162건**(모든 화면 × ko·en, 주요 화면 × ja·zh, 라이트·다크·고대비, 공연 선택 시트·지도 패널·주차 저장 창·대중교통 창·공영주차장 창이 열린 상태 포함 — 열리는 창은 그날 주차 상태에 따라 달라 건수가 조금 변합니다)에서 **위반 0건**입니다([docs/a11y-report.md](docs/a11y-report.md), `scripts/a11y.ts`). 키보드만으로 공연 선택 시트, 여정 타임라인의 경로 전환, 주차 위치 저장을 끝까지 조작하는 흐름도 같은 점검에서 확인합니다. 첫 전수 점검에서 나온 위반 51건(지도 컨테이너 역할, 다크·고대비 모드 대비)은 모두 고쳤습니다.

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
  | SK오픈API(TMAP) | 서비스 약관 — 응답 저장본은 공개 저장소에 두지 않음([D-072](docs/decisions.md)) |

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
- [docs/decisions.md](docs/decisions.md): 설계 결정 기록(D-001 ~ D-082)
- [docs/a11y-report.md](docs/a11y-report.md): 접근성 자동 점검 결과

---

<sub>비공식 시연 서비스입니다. 데이터 출처: 한국체육산업개발(주) 공공데이터(공공데이터포털·문화데이터광장), 한국문화정보원 외 공연정보(통합), KOPIS, 기상청, 국민체육진흥공단, 서울특별시, 송파구·강동구, SK오픈API(TMAP), Open-Meteo.</sub>
