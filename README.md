# 올팍메이트 (OlPark Mate) — 올림픽공원 공공데이터 AI 도우미

> 2026 한국체육산업개발(주) 공공데이터 활용 경진대회 응모작
> **공공데이터 한 번 가공 → 관광객·시민·기관 모두에게 가치**

올림픽공원 공공데이터를 하나의 데이터 엔진으로 모으고, 이를 **MCP 서버로 개방**해서 다음 다섯 가지를 하나의 웹앱(PWA)으로 제공합니다.

1. **AI 도우미**(ko/en/ja/zh): 공연·주차·날씨·유실물·산책 코스·생활체육 안내. 공원 주차장이 붐비면 근처 공영주차장(서울시 공영주차장 + 송파구 주차장정보 파일, 16곳 · 시영 주차장은 실시간 빈자리)을 홈·주차 카드·답변에서 함께 권합니다. 쓰인 데이터 출처는 화면 맨 아래에 모아 보여 줍니다.
2. **공연 후 출차 예보**: 2025년 실제 입출차 기록 2,259,594건을 공연·날씨와 연계한 통계 모델로 "지금 vs 25분 뒤" 대기시간을 비교하고, 차와 지하철 중 귀가 방법을 추천합니다(정확도는 아래 [출차 모델 정확도](#출차-모델-정확도)).
3. **운영자 대시보드**: 행사일 수요 예보(만차 예상, 인력·임시주차장), 운영현황 추이, 사후 리포트, 데이터 품질 리포트.
4. **생활체육** (더보기 메뉴): 스케이트장(겨울), 근처 공공 테니스장, 수영장·스포츠센터(올림픽·분당·일산) 강좌, 축구장, 지샘터 도서, 공원 근처 체육시설. 공지는 제목을 누르면 내용이 펼쳐지고, 옛 글뿐인 데이터는 빼고 그 사실을 적어 둡니다.
5. **좌석 시야**: 예매한 자리(층·구역·열·번호)를 넣으면 실제 공연장 3D 모델 위에서 그 자리의 1인칭 시야와 가림 정도(잘 보임~거의 안 보임), 끝무대·돌출무대 비교를 보여 줍니다.

- **배포 URL: https://opmate.vercel.app** (Vercel, 서울 리전, 실제 키로 동작)
- MCP: `https://opmate.vercel.app/api/mcp` (Streamable HTTP, 인증 없음) → 연결 방법은 [/developers](https://opmate.vercel.app/developers)(운영자 대시보드 안 카드에서 연결, 페이지는 공개)
- 활용 데이터: **한국체육산업개발 41종**(실시간 29 · 저장 파일 3 · 행 수 초과→파일 3 · 응답 없음→저장본 2 · 응답 형식 이상→샘플 2 · 키 없음→샘플 1 · 미연결 1 = 41종, 2026-11-28 실제 호출 점검 [DATA_STATUS.md](DATA_STATUS.md)) + 다른 기관 8종(KOPIS 공연예술통합전산망, 기상청, 국민체육진흥공단 편의시설·전국체육시설, 서울시 도시데이터·지하철·공영주차장, Open-Meteo). 자세한 건 아래 [실제 데이터로 도는지 확인하기](#실제-데이터로-도는지-확인하기)
- 실감형 콘텐츠: **좌석 시야**(KSPO DOME·핸드볼경기장·우리금융아트홀 3D — 자리별로 무대가 어떻게 보이는지, 공연 상세에도 연결), 생태공원 갤러리 사진 233장(산책 코스·챗봇 카드)

## 화면

웹사이트 폭(1280px) 기준입니다. 넓은 화면은 상단 메뉴, 좁은 화면(모바일)은 하단 탭으로 바뀝니다.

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

[docs/model-results.md](docs/model-results.md) 요약입니다. 좋은 점과 한계를 함께 적었습니다.

| 항목 | 값 |
|---|---|
| 학습 데이터 | 2025년 실제 입출차 기록 **2,259,594건**(문화데이터광장 API로 수집), 행사일 95일(저녁 출차 급증으로 감지) |
| 공연 정보 | KOPIS 2025 올림픽공원 공연 127건 — 감지한 행사일 95일 중 **93일**에 그날 열린 공연장·**좌석 수**(KSPO DOME 15,000 · 핸드볼경기장 5,003 · 올림픽홀 2,452 …)·요일별 시작 시각을 붙임 |
| 제외한 데이터 | 원본이 잘린 131일(8·9·11·12월이 정확히 65,534행에서 끊김 — [D-026](docs/decisions.md), 재제공 요청서 [docs/data-request-inout2025.md](docs/data-request-inout2025.md)) |
| 검증 방법 | 시간 순 홀드아웃(2025-09-13 ~ 12-07, 행사 18건) — 학습에 쓰지 않은 뒤쪽 기간으로 평가 |
| 10분당 출차 대수 오차(MAE) | **50.9대** — 기준 모델(행사일 평균 곡선) 51.7대보다 약 1.5% 작음 (KOPIS 넣기 전 51.6대) |
| 방법 비교(홀드아웃) | 평균 곡선 51.7 · 이전 모델 51.6 · **KOPIS 좌석 수로 규모 50.9(채택)** · 좌석 수 비례 59.1 — 채택은 홀드아웃이 아니라 학습 기간 안 검증으로 결정 |
| 90% 출차 완료 시각 오차 | 평균 17분 (이전 18분) |
| 추정값 | 출구 처리량 27.3대/분, 동시 주차 최대(98분위) 3,279대 → 주차 혼잡도 기준(혼잡 55% · 만차 69%) |

**한계**: KOPIS 좌석 수를 넣어 기준 모델보다 나아졌지만 차이는 작습니다(홀드아웃 행사 18건). 실제 관객 수와 공연별 종료 시각이 기록에 없고, 가을·겨울 원본이 잘려 학습 행사가 적기 때문입니다. 그래서 화면에 '보통(중앙값)'과 '혼잡 시(90%)'를 함께 보여 주고, 예측 근거(비슷한 공연 수, 가정값)를 숨기지 않습니다. 출차 예보 화면은 공연을 고르면 KOPIS 일정으로 그날 시작·종료 예상 시각과 추천 출발 시각을 보여 줍니다. 다음 개선: 잘린 달 재제공을 받으면 재학습.

## 실제 데이터로 도는지 확인하기

키가 없거나 API가 응답하지 않으면 앱은 **저장 파일 → 샘플** 순서로 대신 동작합니다. 대신 쓰고 있는지는 숨기지 않고 바로 확인할 수 있습니다.

1. **배포 사이트는 실제 키로 동작합니다**: https://opmate.vercel.app 에 한국체육산업개발·KOPIS·기상청·서울시 키를 넣어 두었습니다.
2. **데이터별 지금 상태**: [/developers](https://opmate.vercel.app/developers)의 데이터 표가 요청 시점에 서버에서 확인한 상태(실시간 / 저장본 / 예시)를 보여 줍니다. 운영자 대시보드의 '데이터 품질 리포트'도 같은 정보에 응답 시간과 품질 문제를 더해 보여 줍니다.
3. **화면마다 출처 표시**: 모든 화면 맨 아래 '데이터 출처'에 쓰인 데이터와 상태 점(초록 = 실시간, 남색 = 저장본, 주황 = 예시)이 나옵니다.
4. **실제 호출 점검 기록**: [DATA_STATUS.md](DATA_STATUS.md)(`scripts/check-apis.ts`가 실제로 호출한 결과, 키 값은 기록하지 않음).

실시간이 아닌 12종과 이유:

| 상태 | 개수 | 데이터 | 이유 |
|---|---|---|---|
| 저장 파일 | 3 | 연계 데이터, 입출차(2024-07), 생태 사진 | 원래 파일 데이터이거나 호출 제한(5초당 1회)으로 미리 수집 |
| 행 수 초과 → 파일 | 3 | 수영·분당·일산 강좌 | 실시간 응답 상한(5,000행)보다 많음(8천~1만 8천 행) |
| 응답 없음 → 저장본 | 2 | 유실물, 공연정보 통합 | 점검 시 타임아웃(간헐적 — 2026-11-28 공연정보는 응답에 약 28초). 사이트는 저장본을 먼저 보여 주고 뒤에서 다시 받음 |
| 응답 형식 이상 → 샘플 | 2 | 운영현황, 스포츠센터 월회원 | 응답에 수치 없이 항목명만 옴(월회원은 2015 백서 목차 31,968건). 데이터 문제로 보고 |
| 키 없음 → 샘플 | 1 | 테니스장 예약현황 | 한국체육산업개발 별도 키(`KSPO_TENNIS_API_KEY`) 미발급. 대신 근처 공공 테니스장 실제 위치를 보여 줌 |

실시간으로 받지만 화면에서 뺀 것: 분당 스포츠센터 공지(2014~2021년 글뿐), 평생교육원 강좌(2015년 스케이트 강습뿐). 제목에 적힌 가장 최근 연도가 작년보다 오래되면 지금 정보처럼 보이지 않게 빼고, 뺐다는 사실을 화면에 적습니다(`lib/data/freshness.ts`).
| 미연결 | 1 | 공연 포스터 정보 | 포스터는 KOPIS·공연정보 통합으로 대신 가져옴 |

## 아키텍처

```mermaid
flowchart LR
  subgraph Sources[공공데이터]
    DG[data.go.kr 파일데이터 10종<br/>CSV·CP949]
    KC[문화데이터광장 api.kcisa.kr<br/>LINK형 API 19종]
    KS[한국체육산업개발<br/>실시간 주차 API]
    EXT[기상청 · 서울시 도시데이터·지하철<br/>Open-Meteo 폴백]
  end
  subgraph Offline[오프라인 파이프라인 scripts/ · GitHub Actions 월 1회]
    F1[fetch-filedata.mjs] --> P1[process-raw.ts]
    F2[fetch-kcisa.ts<br/>입출차 240만 건] --> M1[build-exit-model.ts<br/>설명 가능한 통계 모델]
  end
  DG --> F1
  KC --> F2
  P1 --> PJ[(data/processed/*.json)]
  M1 --> PJ
  FX[(data/fixtures/*.json<br/>키 승인 전 샘플)]
  subgraph App[Next.js 16 on Vercel]
    AD[lib/data/adapters<br/>live → file → fixture<br/>+ source 메타]
    TL[lib/tools<br/>도구 레이어 16종]
    AD --> TL
    TL --> MCP[/api/mcp<br/>MCP 서버/]
    TL --> CHAT[/api/chat<br/>Claude haiku tool use<br/>+ 규칙 기반 폴백/]
    TL --> UI[화면: 홈·출차·캘린더·좌석 시야<br/>유실물·주민·운영자·개발자]
  end
  KC --> AD
  KS --> AD
  EXT --> AD
  PJ --> AD
  FX --> AD
  MCP --> AGENTS[외부 AI 에이전트<br/>Claude · ChatGPT 등]
  CHAT --> USERS[방문객·주민]
  UI --> USERS
  UI --> OPS[운영자]
```

핵심 설계
- **어댑터 1개 = 데이터셋 1개** (`lib/data/adapters/<key>.ts`). 모든 결과에 `source {dataset, provider, url, fetchedAt, mode}`가 붙고, 화면·챗봇·MCP 응답에서 "출처: 한국체육산업개발 ○○" 배지로 노출됩니다.
- **도구 레이어 단일 구현**: `lib/tools`의 도구를 MCP 서버, 챗봇(Claude tool use), REST(`/api/tools/<name>`), 화면이 함께 씁니다.
- **필드명을 추측하지 않음**: data.go.kr 상세페이지 34개, 문화데이터광장 상세페이지 21개, 실제 CSV 헤더와 실제 API 응답으로 확인한 결과를 [docs/datasets](docs/datasets)에 정리했습니다.

## MCP 도구
`get_events` · `get_parking_status` · `predict_exit_wait` · `plan_trip_home` · `get_weather` · `get_crowd_calendar` · `search_lost_items` · `search_faq` · `get_notices` · `get_park_news` · `suggest_park_course` · `get_local_sports` · `get_ops_forecast` · `get_data_quality_report`

```bash
claude mcp add --transport http olpark https://opmate.vercel.app/api/mcp
```

## 실행

```bash
npm install
cp .env.example .env.local        # 키는 없어도 됩니다 (fixture·폴백으로 동작)
npm run dev                        # http://localhost:3000
npm test                           # 단위 테스트(vitest) — GitHub Actions(ci.yml)가 push 마다 린트·타입·테스트
```

데이터 파이프라인
```bash
node scripts/fetch-filedata.mjs          # data.go.kr 파일데이터 10종 → data/raw
npx tsx scripts/process-raw.ts           # 정규화 → data/processed (+ 품질 진단)
npx tsx scripts/make-fixtures.ts         # 키 승인 전 샘플
npx tsx scripts/fetch-kcisa.ts inout linked   # (KCISA_API_KEY 필요) 입출차 240만 건 수집
npx tsx scripts/build-exit-model.ts      # 출차 모델 (data/raw/inout2025.csv 실데이터로 학습, 없을 때만 표시된 합성 데이터)
npx tsx scripts/gen-docs.ts              # docs/datasets, DATA_STATUS.md
BASE_URL=http://localhost:3000 npx tsx --env-file=.env scripts/screenshots.ts   # README 스크린샷 + 접근성 점검
```

## 기술 스택 (SPEC 대비 변경점)
Next.js(App Router) + TypeScript + Tailwind CSS 4, next-intl, Recharts, @modelcontextprotocol/sdk, @anthropic-ai/sdk, Playwright, axe-core.

| 변경 | 이유 |
|---|---|
| Next.js 16, Cache Components 비활성 | 쿠키 기반 다국어 + 외부 API 폴백에서 예측 가능한 캐싱 ([D-003](docs/decisions.md)) |
| `KCISA_API_KEY` 환경변수 추가 | 한국체육산업개발 LINK형 API 19종이 문화데이터광장 키로만 호출됨 ([D-002](docs/decisions.md)) |
| Open-Meteo 폴백 추가 | 기상청 키가 없어도 날씨·우천 경고 동작 ([D-007](docs/decisions.md)) |
| i18n URL 접두어 없음 | SPEC 경로(`/chat`, `/exit` 등) 유지, 쿠키로 언어 선택 ([D-004](docs/decisions.md)) |
| 출차 모델: 합성 데이터 → 2025 실데이터 | 처음엔 입출차 원본이 키 승인 대상이라 합성 데이터로 시연([D-010](docs/decisions.md)), 키 승인 후 2025년 241만 건으로 재학습([D-026](docs/decisions.md)) |

## 문서
- [DATA_STATUS.md](DATA_STATUS.md): 활용 데이터 개수와 상태
- [docs/datasets/](docs/datasets): 데이터셋별 확인한 필드·매핑·품질 이슈
- [docs/model.md](docs/model.md) · [docs/model-results.md](docs/model-results.md): 출차 예측 방법·가정·검증
- [docs/ops-plan.md](docs/ops-plan.md): 2028년까지 운영 계획(무료 호스팅, LLM 비용 상한, 자동 갱신, 폴백)
- [docs/data-feedback.md](docs/data-feedback.md): 발견한 데이터 문제와 추가 개방 요청 (기획서 5장)
- [docs/decisions.md](docs/decisions.md): 설계 결정 기록
- [docs/a11y-report.md](docs/a11y-report.md): 접근성 자동 점검 결과

## 접근성·공익성
4개 언어, 웹사이트형 레이아웃(좁은 화면은 하단 탭), 글자 크게·다크 모드·고대비 토글, 본문 바로가기, 키보드 포커스 표시, 차트 표 보기 전환, 색만으로 정보를 전달하지 않음(라벨·범례 병기). axe-core(WCAG 2.1 A/AA) 자동 점검은 18개 화면(ko/en × 9)에서 위반 0건입니다(2026-11-28 점검, [docs/a11y-report.md](docs/a11y-report.md)).

---
비공식 시연 서비스입니다. 데이터 출처: 한국체육산업개발(주) 공공데이터(공공데이터포털·문화데이터광장), 기상청, 서울특별시, Open-Meteo.
