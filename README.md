<div align="center">

<img src="public/icons/icon-512.png" width="96" alt="올팍메이트 아이콘" />

# 올팍메이트

**공연 보러 온 관객 · 산책하는 시민 · 근처 주민 · 공원 운영자**<br />
올림픽공원 공공데이터를 한데 모아, 공연 날 주차와 출차부터 내 좌석 시야·산책·생활체육까지 묻고 바로 답을 받는 웹 서비스

[서비스 바로 쓰기](https://opmate.vercel.app) · [40초 시연](#시연) · [출차 예측은 이렇게 검증했어요](#출차-모델-정확도) · [데이터가 실제로 도는지 확인하기](#실제-데이터로-도는지-확인하기) · [MCP로 데이터 쓰기](#mcp-서버)

[![검증 (린트·타입·테스트)](https://github.com/HwangJuseok/OlPark_Mate/actions/workflows/ci.yml/badge.svg)](https://github.com/HwangJuseok/OlPark_Mate/actions/workflows/ci.yml)
[![데이터 월간 자동 갱신](https://github.com/HwangJuseok/OlPark_Mate/actions/workflows/refresh-data.yml/badge.svg)](https://github.com/HwangJuseok/OlPark_Mate/actions/workflows/refresh-data.yml)
![접근성 WCAG 2.1 AA 위반 0](https://img.shields.io/badge/%EC%A0%91%EA%B7%BC%EC%84%B1%20WCAG%202.1%20AA-%EC%9C%84%EB%B0%98%200%EA%B1%B4-2ea44f)
![4개 언어](https://img.shields.io/badge/%EC%96%B8%EC%96%B4-ko%20%C2%B7%20en%20%C2%B7%20ja%20%C2%B7%20zh-0c8541)

2026 한국체육산업개발(주) 공공데이터 활용 경진대회 응모작

<table>
  <tr>
    <td align="center"><img src="screenshots/mobile/1-home.png" width="200" alt="홈: 오늘 요약·공연·주차" /></td>
    <td align="center"><img src="screenshots/mobile/2-exit.png" width="200" alt="공연 후 출차 예보" /></td>
    <td align="center"><img src="screenshots/mobile/3-seats.png" width="200" alt="좌석 시야 3D" /></td>
    <td align="center"><img src="screenshots/mobile/4-chat.png" width="200" alt="AI 도우미" /></td>
  </tr>
  <tr>
    <td align="center"><sub>오늘 요약 · 공연 · 주차</sub></td>
    <td align="center"><sub>공연 후 출차 예보</sub></td>
    <td align="center"><sub>내 좌석에서 본 무대</sub></td>
    <td align="center"><sub>AI 도우미</sub></td>
  </tr>
</table>

</div>

---

## 시연

<div align="center">
<img src="screenshots/demo.gif" width="300" alt="시연: 오늘 요약 → 근처 공영주차장 → 내 공연 저장 → 출차 예보 → 내 좌석 시야 → AI 도우미 → 생활체육 공지" />
<br /><sub>오늘 요약 → 근처 공영주차장 → '내 공연' 저장 → 출차 예보 → 내 좌석에서 본 무대 → AI 도우미 → 생활체육 공지 (약 40초, <code>scripts/demo-gif.ts</code>로 자동 녹화)</sub>
</div>

## 무엇을 하나요

올림픽공원 공공데이터를 하나의 데이터 엔진으로 모으고, 이를 **MCP 서버로도 개방**해서 하나의 웹앱(PWA, 홈 화면에 설치 가능)으로 제공합니다.

| | 기능 | 쓰는 데이터 |
|---|---|---|
| ⭐ | **내 공연** — 공연 상세에서 보러 가는 날을 골라 저장하면 홈 맨 위에 그 공연 카드: 그날 시작·종료 예상 시각, 출차 예보·내 좌석 시야 바로가기, **역에서 가는 길**(가까운 역별 도보 시간, ♿ 엘리베이터·리프트에서 계단 없이 가는 길, 카카오맵 길 보기), 휴대폰 캘린더에 추가(.ics, 2시간 전 알림). 서버에 저장하지 않음(이 브라우저에만) | KOPIS 요일별 시작 시각·러닝타임, TMAP 보행자 경로, 서울시 지하철 엘리베이터·리프트 위치 |
| 🏠 | **오늘 요약** — 오늘 공연 수, 주차·교통·날씨를 한 줄씩. 공원 주차장이 붐비면 근처 공영주차장을 바로 권함 | 공연정보·KOPIS, 실시간 주차, 기상청, 서울시 공영주차장 |
| 💬 | **AI 도우미** (한국어·영어·일본어·중국어) — 공연·주차·날씨·유실물·산책 코스·생활체육을 물으면 데이터로 답하고, 답에 쓴 출처를 함께 보여 줌 | 도구 15종(아래 MCP와 같은 도구) |
| 🚗 | **공연 후 출차 예보** — "지금 출발 vs 25분 뒤" 대기시간을 비교하고 차·지하철 중 귀가 방법 추천. 공연을 고르면 그날 시작·종료 예상 시각과 추천 출발 시각. 역까지 걷기는 TMAP 실제 경로, 집까지는 주요 목적지 대중교통 경로 | 2025 입출차 기록 2,259,594건, KOPIS 공연 일정·좌석 수, 날씨, TMAP 보행자·대중교통 |
| 🅿️ | **근처 공영주차장 추천** — 공원 주차장이 '혼잡·만차'면 3km 안 공영주차장 22곳을 가까운 순으로. 시영 주차장은 실시간 빈자리, ♿ 장애인 전용 주차구역이 있는 곳만 골라 보기 | 서울시 공영주차장 안내·실시간 주차대수, 송파구·강동구 주차장정보 |
| 💺 | **좌석 시야** — 예매한 자리(층·구역·열·번호)를 넣으면 KSPO DOME·핸드볼경기장·우리금융아트홀 3D 모델 위에서 1인칭 시야와 가림 정도, 끝무대·돌출무대 비교 | 실감형 콘텐츠(공연장 3D) |
| 📅 | **붐빔 캘린더** — 날짜별 예상 붐빔과 그 이유(행사·주말·계절), 서울시 실시간 인구 | 공연·대관, 서울시 도시데이터 |
| 🔎 | **유실물 찾기** — 습득물 공고를 물건·장소·날짜로 검색(개인정보는 가려서) | 유실물 공고 |
| 🏃 | **생활체육** (더보기) — 스케이트장·테니스장·수영장·스포츠센터(올림픽·분당·일산) 강좌·축구장·도서관·근처 체육시설. 공지는 눌러서 펼침 | 한국체육산업개발 시설 공지·강좌, 전국체육시설 |
| 📊 | **운영자 대시보드** — 행사일 수요 예보(만차 예상, 안내 인력·임시주차장 제안), 운영현황 추이, 사후 리포트, 데이터 품질 리포트 | 출차 모델, 혼잡도 이력, 전체 데이터 상태 |

- **배포 주소: https://opmate.vercel.app** (Vercel 서울 리전, 실제 키로 동작)
- **활용 데이터**
  - 한국체육산업개발 **41종**: 실시간 29 · 저장 파일 3 · 행 수 초과→파일 3 · 응답 없음→저장본 2 · 응답 형식 이상→샘플 2 · 키 없음→샘플 1 · 미연결 1. 2026-11-28에 실제로 호출해서 점검한 결과는 [DATA_STATUS.md](DATA_STATUS.md)에 있습니다.
  - 다른 기관 **8종**: KOPIS 공연예술통합전산망, 기상청, 국민체육진흥공단 편의시설·전국체육시설, 서울시 도시데이터·지하철·공영주차장, Open-Meteo
  - 구청 주차장정보 파일 **2종**: 송파구·강동구
  - 길안내: SK오픈API TMAP(장소·보행자·대중교통)·지오비전 퍼즐(지하철 혼잡도), 서울시 지하철 엘리베이터·출입구 리프트 위치, 지하철역 좌표. 무료 한도가 작아 앱 실행 중에는 부르지 않고 `scripts/build-venue-access.ts`로 저장본만 만듭니다.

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

유실물·운영자·개발자 화면은 위쪽만 담았습니다. 영문 화면은 [screenshots/en](screenshots/en)에 있습니다.

## 출차 모델 정확도

[docs/model-results.md](docs/model-results.md)의 요약입니다. 좋은 점과 한계를 함께 적었습니다.

| 항목 | 값 |
|---|---|
| 학습 데이터 | 2025년 실제 입출차 기록 **2,259,594건**(문화데이터광장 API로 수집). 저녁 출차 급증으로 행사일 95일을 감지 |
| 공연 정보 | KOPIS 2025 올림픽공원 공연 127건. 감지한 행사일 95일 중 **93일**에 그날 열린 공연장·**좌석 수**(KSPO DOME 15,000 · 핸드볼경기장 5,003 · 올림픽홀 2,452 …)·요일별 시작 시각을 붙임 |
| 제외한 데이터 | 원본이 잘린 131일. 8·9·11·12월이 정확히 65,534행에서 끊겨 있음([D-026](docs/decisions.md), 재제공 요청서 [docs/data-request-inout2025.md](docs/data-request-inout2025.md)) |
| 검증 방법 | 시간 순 홀드아웃(2025-09-13 ~ 12-07, 행사 18건). 학습에 쓰지 않은 뒤쪽 기간으로 평가 |
| 10분당 출차 대수 오차(MAE) | **50.9대**. 기준 모델(행사일 평균 곡선) 51.7대보다 약 1.5% 작음(KOPIS를 넣기 전 51.6대) |
| 방법 비교(홀드아웃) | 평균 곡선 51.7 · 이전 모델 51.6 · **KOPIS 좌석 수로 규모 50.9(채택)** · 좌석 수 비례 59.1. 채택은 홀드아웃이 아니라 학습 기간 안 검증으로 정함 |
| 90% 출차 완료 시각 오차 | 평균 17분 (이전 18분) |
| 추정값 | 출구 처리량 27.3대/분, 동시 주차 최대(98분위) 3,279대 → 주차 혼잡도 기준(혼잡 55% · 만차 69%) |

**한계**: KOPIS 좌석 수를 넣어 기준 모델보다 나아졌지만 차이는 작습니다(홀드아웃 행사 18건).
- 실제 관객 수와 공연별 종료 시각이 기록에 없습니다.
- 가을·겨울 원본이 잘려 학습할 행사가 적습니다.

그래서 화면에 '보통(중앙값)'과 '혼잡 시(90%)'를 함께 보여 주고, 예측 근거(비슷한 공연 수, 가정값)도 숨기지 않습니다. 잘린 달의 원본을 다시 받으면 재학습할 예정입니다.

## 실제 데이터로 도는지 확인하기

키가 없거나 API가 응답하지 않으면 앱은 **저장 파일 → 샘플** 순서로 대신 동작합니다. 그럴 때도 숨기지 않고 바로 확인할 수 있습니다.

1. **배포 사이트는 실제 키로 동작합니다**: https://opmate.vercel.app 에 한국체육산업개발·KOPIS·기상청·서울시 키를 넣어 두었습니다.
2. **데이터별 지금 상태**: [/developers](https://opmate.vercel.app/developers)의 데이터 표는 요청 시점에 서버에서 확인한 상태(실시간 / 저장본 / 예시)를 보여 줍니다. 운영자 대시보드의 '데이터 품질 리포트'는 같은 정보에 응답 시간과 품질 문제를 더해 보여 줍니다.
3. **화면마다 출처 표시**: 모든 화면 맨 아래 '데이터 출처'에 쓰인 데이터와 상태 점(초록 = 실시간, 남색 = 저장본, 주황 = 예시)이 나옵니다.
4. **실제 호출 점검 기록**: [DATA_STATUS.md](DATA_STATUS.md)는 `scripts/check-apis.ts`가 실제로 호출한 결과입니다. 키 값은 기록하지 않습니다.

한국체육산업개발 데이터 중 실시간이 아닌 12종과 이유:

| 상태 | 개수 | 데이터 | 이유 |
|---|---|---|---|
| 저장 파일 | 3 | 연계 데이터, 입출차(2024-07), 생태 사진 | 원래 파일 데이터이거나, 호출 제한(5초당 1회) 때문에 미리 수집 |
| 행 수 초과 → 파일 | 3 | 수영·분당·일산 강좌 | 실시간 응답 상한(5,000행)보다 많음(8천~1만 8천 행) |
| 응답 없음 → 저장본 | 2 | 유실물, 공연정보 통합 | 점검 때 타임아웃(간헐적, 2026-11-28 공연정보는 응답에 약 28초). 사이트는 저장본을 먼저 보여 주고 뒤에서 다시 받음 |
| 응답 형식 이상 → 샘플 | 2 | 운영현황, 스포츠센터 월회원 | 응답에 수치 없이 항목명만 옴(월회원은 2015 백서 목차 31,968건). 데이터 문제로 보고함 |
| 키 없음 → 샘플 | 1 | 테니스장 예약현황 | 한국체육산업개발 별도 키(`KSPO_TENNIS_API_KEY`)가 아직 없음. 샘플 표는 보여 주지 않고, 근처 공공 테니스장 실제 위치를 보여 줌 |
| 미연결 | 1 | 공연 포스터 정보 | 포스터는 KOPIS·공연정보 통합에서 대신 가져옴 |

**실시간으로 받지만 화면에서 뺀 것**: 분당 스포츠센터 공지(2014~2021년 글뿐), 평생교육원 강좌(2015년 스케이트 강습뿐). 제목에 적힌 가장 최근 연도가 작년보다 오래되면 지금 정보처럼 보이지 않게 빼고, 뺐다는 사실을 화면에 적습니다(`lib/data/freshness.ts`). 데이터에서 발견한 문제는 [docs/data-feedback.md](docs/data-feedback.md)에 정리했습니다.

## 아키텍처

```mermaid
flowchart LR
  subgraph Sources[공공데이터]
    DG[data.go.kr 파일데이터<br/>CSV · odcloud]
    KC[문화데이터광장 api.kcisa.kr<br/>LINK형 API]
    KS[한국체육산업개발<br/>실시간 주차 API]
    EXT[KOPIS · 기상청 · 국민체육진흥공단<br/>서울시 도시데이터·지하철·공영주차장<br/>Open-Meteo 폴백]
    GU[송파구·강동구<br/>주차장정보 파일]
  end
  subgraph Offline[오프라인 파이프라인 scripts/ · GitHub Actions 월 1회]
    F1[fetch-filedata · process-raw]
    F2[fetch-kcisa 입출차 240만 건<br/>fetch-kopis-history] --> M1[build-exit-model<br/>설명 가능한 통계 모델]
    S1[snapshot-live<br/>실시간 API 저장본]
    P2[process-parking-files]
  end
  DG --> F1
  KC --> F2
  GU --> P2
  F1 --> PJ[(data/processed/*.json)]
  M1 --> PJ
  S1 --> PJ
  P2 --> PJ
  FX[(data/fixtures<br/>키 없을 때 샘플)]
  subgraph App[Next.js 16 on Vercel]
    AD[lib/data/adapters<br/>live → 저장본 → 샘플<br/>+ 출처 메타]
    TL[lib/tools<br/>도구 15종]
    AD --> TL
    TL --> MCP[/api/mcp<br/>MCP 서버/]
    TL --> CHAT[/api/chat<br/>Claude tool use<br/>+ 규칙 기반 폴백/]
    TL --> UI[화면: 홈·출차·캘린더·좌석 시야<br/>유실물·생활체육·운영자·개발자]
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
- **저장본 먼저, 실시간은 뒤에서**: 느린 API(유실물·생활체육·공지 등)는 저장본을 바로 보여 주고 응답을 보낸 뒤 새로 받습니다. 첫 로딩이 15~25초에서 0.1초 안으로 줄었습니다([D-039](docs/decisions.md)).
- **도구 레이어는 한 번만 구현**: `lib/tools`의 도구를 MCP 서버, 챗봇(Claude tool use), REST(`/api/tools/<name>`), 화면이 함께 씁니다.
- **필드명을 추측하지 않음**: 상세페이지 명세, 실제 CSV 헤더, 실제 API 응답으로 확인한 필드만 씁니다. 확인한 결과는 [docs/datasets](docs/datasets)에 정리했습니다.
- **개인정보 가리기**: 유실물 공고·공지의 전화번호·이메일·주민번호·카드번호·이름을 가립니다(`lib/data/mask.ts`, 테스트 있음).

## MCP 서버

`https://opmate.vercel.app/api/mcp` (Streamable HTTP, 인증 없음). 연결 방법은 [/developers](https://opmate.vercel.app/developers)에 있습니다.

`get_events` · `get_parking_status` · `predict_exit_wait` · `plan_trip_home` · `get_weather` · `get_crowd_calendar` · `search_lost_items` · `search_faq` · `get_notices` · `get_park_news` · `suggest_park_course` · `get_local_sports` · `find_facilities` · `get_ops_forecast` · `get_data_quality_report`

```bash
claude mcp add --transport http olpark https://opmate.vercel.app/api/mcp
```

## 실행

```bash
npm install
cp .env.example .env.local        # 키는 없어도 됩니다(저장본·샘플로 동작)
npm run dev                        # http://localhost:3000
npm test                           # 단위 테스트 36개(vitest)
npm run lint && npm run typecheck
```

데이터 파이프라인
```bash
node scripts/fetch-filedata.mjs                 # data.go.kr 파일데이터 → data/raw
npx tsx scripts/process-raw.ts                  # 정규화 → data/processed (+ 품질 진단)
npx tsx scripts/process-parking-files.ts        # 송파구·강동구 주차장정보 → data/processed/parkingFiles.json
npx tsx --env-file=.env scripts/build-venue-access.ts   # 역→공연장 도보·엘리베이터(저장본에 없는 것만). 혼잡도는 --puzzle=N (SK 한도 월 10회)
npx tsx --conditions=react-server --env-file=.env scripts/snapshot-live.ts   # 실시간 API 저장본(장애 시 폴백용)
npx tsx scripts/fetch-kcisa.ts inout linked     # (키 필요) 입출차 240만 건 수집
npx tsx scripts/build-exit-model.ts             # 출차 모델 학습·검증
npx tsx --conditions=react-server --env-file=.env scripts/check-apis.ts && npx tsx scripts/gen-docs.ts   # DATA_STATUS.md, docs/datasets
BASE_URL=http://localhost:3000 npx tsx --env-file=.env scripts/screenshots.ts   # README 스크린샷 + 접근성 점검
BASE_URL=http://localhost:3000 npx tsx scripts/demo-gif.ts                       # 시연 GIF(screenshots/demo.gif)
```

## 운영

- **자동 점검**: push 마다 GitHub Actions(`ci.yml`)가 린트·타입 검사·테스트를 돌립니다.
- **월간 자동 갱신**: 매월 2일 06:00(`refresh-data.yml`)에 파일데이터·입출차를 다시 받고, 키가 있는 실시간 데이터의 저장본을 갱신합니다. 출차 모델과 문서도 다시 만들어 커밋하고, Vercel이 자동으로 재배포합니다. 필요한 키 이름은 워크플로의 `env`에 모두 적어 두었습니다(GitHub Secrets에 같은 이름으로 등록).
- **비용**: Vercel Hobby(무료). 챗봇은 단순한 질문을 규칙으로 먼저 답하고, LLM 사용에는 하루 예산 상한이 있습니다([docs/ops-plan.md](docs/ops-plan.md)).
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
| 출차 모델: 합성 데이터 → 2025 실데이터 | 처음엔 입출차 원본이 키 승인 대상이라 합성 데이터로 시연([D-010](docs/decisions.md)), 키 승인 후 2025년 241만 건으로 재학습([D-026](docs/decisions.md)) |

## 접근성·공익성

- 4개 언어를 지원합니다.
- 웹사이트형 레이아웃이고, 좁은 화면에서는 아래 탭으로 바뀝니다.
- 글자 크게·다크 모드·고대비를 켜고 끌 수 있습니다.
- 본문 바로가기와 키보드 포커스 표시가 있습니다.
- 페이지마다 탭 제목이 다릅니다.
- 차트는 표로 바꿔 볼 수 있습니다.
- 색만으로 정보를 전달하지 않습니다(라벨·범례를 함께 표시).
- axe-core(WCAG 2.1 A/AA) 자동 점검 결과 18개 화면(ko/en × 9)에서 **위반 0건**입니다(2026-11-28 점검, [docs/a11y-report.md](docs/a11y-report.md)).

## 문서

- [DATA_STATUS.md](DATA_STATUS.md): 활용 데이터 개수와 상태(실제 호출 점검)
- [docs/datasets/](docs/datasets): 데이터셋별로 확인한 필드·매핑·품질 이슈
- [docs/model.md](docs/model.md) · [docs/model-results.md](docs/model-results.md): 출차 예측 방법·가정·검증
- [docs/data-feedback.md](docs/data-feedback.md): 발견한 데이터 문제와 추가 개방 요청
- [docs/data-request-inout2025.md](docs/data-request-inout2025.md): 잘린 입출차 원본 재제공 요청서
- [docs/ops-plan.md](docs/ops-plan.md): 2028년까지 운영 계획(무료 호스팅, LLM 비용 상한, 자동 갱신, 폴백)
- [docs/decisions.md](docs/decisions.md): 설계 결정 기록(D-001 ~ D-049)
- [docs/a11y-report.md](docs/a11y-report.md): 접근성 자동 점검 결과

---

<sub>비공식 시연 서비스입니다. 데이터 출처: 한국체육산업개발(주) 공공데이터(공공데이터포털·문화데이터광장), KOPIS, 기상청, 국민체육진흥공단, 서울특별시, 송파구·강동구, Open-Meteo.</sub>
