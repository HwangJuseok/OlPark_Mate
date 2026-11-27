# 올팍메이트 (OlPark Mate) — 올림픽공원 공공데이터 AI 도우미

> 2026 한국체육산업개발(주) 공공데이터 활용 경진대회 응모작
> **공공데이터 한 번 가공 → 관광객·시민·기관 모두에게 가치**

올림픽공원 공공데이터를 하나의 데이터 엔진으로 모으고, 이를 **MCP 서버로 개방**해서 다음 다섯 가지를 하나의 웹앱(PWA)으로 제공합니다.

1. **AI 도우미**(ko/en/ja/zh): 공연·주차·날씨·유실물·산책 코스·생활체육 안내. 쓰인 데이터 출처는 화면 맨 아래에 모아 보여 줍니다.
2. **공연 후 출차 예보**: 입출차 데이터를 공연·날씨와 연계한 통계 모델로 "지금 vs 25분 뒤" 대기시간을 비교하고, 차와 지하철 중 귀가 방법을 추천합니다.
3. **운영자 대시보드**: 행사일 수요 예보(만차 예상, 인력·임시주차장), 운영현황 추이, 사후 리포트, 데이터 품질 리포트.
4. **주민 모드**: 스케이트장(겨울), 테니스 빈 코트, 수영·스포츠센터(올림픽·분당·일산) 강좌, 축구장, 교육강좌, 도서.
5. **좌석 시야**: 예매한 자리(층·구역·열·번호)를 넣으면 실제 공연장 3D 모델 위에서 그 자리의 1인칭 시야와 가림 정도(잘 보임~거의 안 보임), 끝무대·돌출무대 비교를 보여 줍니다.

- 배포 URL: `https://<배포 후 기입>.vercel.app` (Vercel 연결 후)
- MCP: `https://<배포 URL>/api/mcp` (Streamable HTTP, 인증 없음) → 연결 방법은 앱의 **/developers**(운영자 대시보드 안 카드에서 연결, 페이지는 공개)
- 활용 데이터: **한국체육산업개발 38종**(실시간 live 19종 · 파일 3종 · 키오류→파일 6종 · 키 없음→샘플 7종 등, 실제 호출 점검 결과는 [DATA_STATUS.md](DATA_STATUS.md)) + 보조 4종(기상청, 서울시 도시데이터·지하철, Open-Meteo)
- 실감형 콘텐츠: **좌석 시야**(KSPO DOME·핸드볼경기장·우리금융아트홀 3D — 자리별로 무대가 어떻게 보이는지, 공연 상세에도 연결), 생태공원 갤러리 사진 233장(산책 코스·챗봇 카드)

## 화면

웹사이트 폭(1280px) 기준입니다. 넓은 화면은 상단 메뉴, 좁은 화면(모바일)은 하단 탭으로 바뀝니다.

| 홈 | AI 도우미 | 출차 예보 |
|---|---|---|
| ![홈](screenshots/ko/01-home.png) | ![AI 도우미](screenshots/ko/02-chat.png) | ![출차 예보](screenshots/ko/03-exit.png) |

| 붐빔 캘린더 | 좌석 시야 | 유실물 찾기 |
|---|---|---|
| ![붐빔 캘린더](screenshots/ko/04-calendar.png) | ![좌석 시야](screenshots/ko/05-seats.png) | ![유실물 찾기](screenshots/ko/06-lost.png) |

| 주민 모드 | 운영자 대시보드 | 개발자·MCP (대시보드 안) |
|---|---|---|
| ![주민 모드](screenshots/ko/07-local.png) | ![운영자 대시보드](screenshots/ko/08-admin.png) | ![개발자·MCP](screenshots/ko/09-developers.png) |

유실물·운영자·개발자 화면은 위쪽만 담았습니다. 영문 화면은 [screenshots/en](screenshots/en)에 있습니다.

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
claude mcp add --transport http olpark https://<배포 URL>/api/mcp
```

## 실행

```bash
npm install
cp .env.example .env.local        # 키는 없어도 됩니다 (fixture·폴백으로 동작)
npm run dev                        # http://localhost:3000
```

데이터 파이프라인
```bash
node scripts/fetch-filedata.mjs          # data.go.kr 파일데이터 10종 → data/raw
npx tsx scripts/process-raw.ts           # 정규화 → data/processed (+ 품질 진단)
npx tsx scripts/make-fixtures.ts         # 키 승인 전 샘플
npx tsx scripts/fetch-kcisa.ts inout linked   # (KCISA_API_KEY 필요) 입출차 240만 건 수집
npx tsx scripts/build-exit-model.ts      # 출차 모델 (실데이터 없으면 표시된 합성 데이터)
npx tsx scripts/gen-docs.ts              # docs/datasets, DATA_STATUS.md
BASE_URL=http://localhost:3123 npx tsx scripts/screenshots.ts   # 스크린샷 + 접근성 점검 + PWA 아이콘
```

## 기술 스택 (SPEC 대비 변경점)
Next.js(App Router) + TypeScript + Tailwind CSS 4, next-intl, Recharts, @modelcontextprotocol/sdk, @anthropic-ai/sdk, Playwright, axe-core.

| 변경 | 이유 |
|---|---|
| Next.js 16, Cache Components 비활성 | 쿠키 기반 다국어 + 외부 API 폴백에서 예측 가능한 캐싱 ([D-003](docs/decisions.md)) |
| `KCISA_API_KEY` 환경변수 추가 | 한국체육산업개발 LINK형 API 19종이 문화데이터광장 키로만 호출됨 ([D-002](docs/decisions.md)) |
| Open-Meteo 폴백 추가 | 기상청 키가 없어도 날씨·우천 경고 동작 ([D-007](docs/decisions.md)) |
| i18n URL 접두어 없음 | SPEC 경로(`/chat`, `/exit` 등) 유지, 쿠키로 언어 선택 ([D-004](docs/decisions.md)) |
| 출차 모델 합성 데이터 시연 | 입출차 원본이 키 승인 대상 → 같은 파이프라인을 표시된 합성 데이터로 구동 ([D-010](docs/decisions.md)) |

## 문서
- [DATA_STATUS.md](DATA_STATUS.md): 활용 데이터 개수와 상태
- [docs/datasets/](docs/datasets): 데이터셋별 확인한 필드·매핑·품질 이슈
- [docs/model.md](docs/model.md) · [docs/model-results.md](docs/model-results.md): 출차 예측 방법·가정·검증
- [docs/ops-plan.md](docs/ops-plan.md): 2028년까지 운영 계획(무료 호스팅, LLM 비용 상한, 자동 갱신, 폴백)
- [docs/data-feedback.md](docs/data-feedback.md): 발견한 데이터 문제와 추가 개방 요청 (기획서 5장)
- [docs/decisions.md](docs/decisions.md): 설계 결정 기록
- [docs/a11y-report.md](docs/a11y-report.md): 접근성 자동 점검 결과

## 접근성·공익성
4개 언어, 모바일 우선, 글자 크게·고대비 토글, 본문 바로가기, 키보드 포커스 표시, 차트 표 보기 전환, 색만으로 정보를 전달하지 않음(라벨·범례 병기). axe-core(WCAG 2.1 A/AA) 자동 점검은 16개 화면(ko/en × 8)에서 위반 0건입니다(점검 시점 기준).

---
비공식 시연 서비스입니다. 데이터 출처: 한국체육산업개발(주) 공공데이터(공공데이터포털·문화데이터광장), 기상청, 서울특별시, Open-Meteo.
