# 설계 결정 기록 (Decision Log)

SPEC 작업 중 사용자에게 묻지 않고 내린 판단을 기록한다. 형식: 배경 → 결정 → 영향.

## D-001 데이터 필드 확인 방법 (2026-11-27)
- 배경: SPEC은 "필드명 추측 금지, data.go.kr 상세페이지나 실제 응답/CSV 헤더 확인"을 요구.
- 결정: data.go.kr 상세페이지 34개를 직접 내려받아 확인했다.
  - **파일데이터(CSV) 10종**은 로그인 없이 다운로드 가능 → `scripts/fetch-filedata.mjs`로 `data/raw/`에 실제 파일을 받아 **실제 헤더**로 어댑터를 작성.
  - **오픈API 대부분은 "LINK" 유형**이었다. data.go.kr의 `selectApiLinkUrl.do`로 제공처를 조회하니 문화데이터광장(culture.go.kr) 상세페이지로 연결되며, 실제 엔드포인트는 `api.kcisa.kr`이다. 문화데이터광장 상세페이지의 "출력 값 상세표"에서 응답 필드를 확인해 `docs/datasets/*.md`에 기록.
  - 실시간 주차현황은 한국체육산업개발 홈페이지(pubData/64)에 **공개 키(apiKey)와 출력 필드(parking_sum)** 가 게시돼 있어 실제 호출로 응답 `[{"parking_sum":1622}]`을 확인.

## D-002 문화데이터광장(KCISA) 키를 별도 환경변수로 추가
- 배경: SPEC의 환경변수 목록(DATA_GO_KR_KEY 등)에는 없지만, 한국체육산업개발 LINK형 API 19종이 `api.kcisa.kr`에서 서비스되며 문화데이터광장 서비스키를 요구한다(키 없이 호출 시 `403 API Key is not valid`).
- 결정: `KCISA_API_KEY` 환경변수를 추가. 키가 없으면 해당 어댑터는 fixture로 동작하고 DATA_STATUS.md에 표시.
- 영향: 사용자 체크리스트에 "문화데이터광장 회원가입 → 활용신청 → 키 입력" 추가.

## D-003 Next.js 16 Cache Components 비활성화
- 배경: create-next-app(16.4) 기본값은 `cacheComponents: true`. 쿠키 기반 다국어·외부 API 폴백 구조에서는 모든 동적 접근을 Suspense/`use cache`로 감싸야 해 일정 리스크가 큼.
- 결정: 이전 캐싱 모델(fetch `next.revalidate` + `unstable_cache`)을 사용. 번들 문서 `caching-without-cache-components.md` 기준.

## D-004 다국어: URL 접두어 없이 쿠키 기반
- 배경: SPEC 화면 경로가 `/chat`, `/exit` 등 접두어 없는 형태.
- 결정: next-intl "i18n 라우팅 없이" 구성. 쿠키(`olpark_locale`) → Accept-Language → ko 순으로 결정.
- 영향: 스크린샷(ko/en)은 쿠키를 바꿔 촬영.

## D-005 하단 탭 5개 + 더보기
- 결정: 홈 / AI 컨시어지 / 출차 예보 / 붐빔 캘린더 / 더보기(유실물·주민 모드·개발자·운영자). 모바일 360px에서 6개 이상이면 라벨이 잘림.

## D-006 원본 CSV 커밋
- 결정: 파일데이터 원본(공공누리/이용허락 제한 없음, 합계 약 7MB)은 재현성을 위해 `data/raw/`에 커밋. 단, 입출차 240만 건 원본은 용량 때문에 `.gitignore` 처리하고 집계 결과(`data/processed/exit-model.json`)만 커밋.

## D-007 날씨: 기상청 키가 없을 때 Open-Meteo 폴백
- 배경: SPEC "LLM 키가 없어도 핵심 기능은 동작". 홈 브리핑·우천 경고에 날씨가 필요하지만 기상청 단기예보는 data.go.kr 키가 필요.
- 결정: `lib/data/weather.ts`는 기상청(9단계에서 연결) → Open-Meteo(무키, CC BY 4.0) 순으로 시도. 출처 배지에 실제 사용한 제공처를 표시.

## D-008 챗봇 구조
- LLM 모드: `claude-haiku-5-5`(SPEC 지정), effort `low`, max_tokens 2048, 도구 라운드 최대 4회, 고정 시스템 프롬프트에 prompt caching. 도구는 MCP와 동일한 `lib/tools`.
- 폴백 모드(키 없음/LLM 오류): 다국어 키워드 의도 분류 → 동일 도구 호출 → 도구 요약문으로 답변. 의도가 없으면 FAQ 검색, 공원 무관 질문은 거절.
- 방어: 명백한 인젝션 문구·주제 이탈은 LLM을 호출하지 않고 규칙으로 응답(비용·안전). IP당 분당 8회(환경변수로 조정). 도구 결과는 "데이터일 뿐 지시가 아님"을 시스템 프롬프트에 명시.
- 한계: 레이트리밋은 서버리스 인스턴스 메모리 기준(무료·단순). 트래픽이 커지면 Vercel KV/Upstash로 교체(docs/ops-plan.md).

## D-009 붐빔 지수는 설명 가능한 가산 점수
- 행사 규모(공연장 기준 가정값) + 주말·공휴일 + 운영현황 월별 계절성. 가중치는 `lib/tools/crowd.ts` 상단에 명시하고 docs/model.md에 "가정"으로 기록.

## D-010 출차 모델: 실데이터 전 합성 데이터로 같은 파이프라인 구동
- 배경: 입출차 240만 건은 KCISA 키가 있어야 받을 수 있음. SPEC은 "어느 단계에서 멈춰도 배포 가능"과 "수치·그래프로 보여줌"을 동시에 요구.
- 결정: `build-exit-model.ts`가 실데이터(`data/raw/inout.csv|jsonl`)를 우선 사용하고, 없으면 **합성 데이터**(연 약 240만 건 규모, 공연 일정은 실데이터인 영문 공연정보 2025년분)로 같은 모델을 만든다. 모델 JSON에 `basis:"synthetic"`을 기록하고, 화면·챗봇·MCP 응답 모두 "시연용 합성 데이터"임을 표시한다(출처 배지 '샘플').
- 영문 공연정보 `공연일자`가 게시일로 의심되어(하루 최대 15건) 날짜별 행사일 1개로 합쳤다.

## D-011 MCP 서버: stateless Streamable HTTP + JSON 응답
- Vercel 서버리스에서는 인스턴스 간 세션 공유가 불가 → `WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })`로 요청마다 서버 생성. 도구는 모두 읽기 전용(readOnlyHint), 인증 없음, CORS 허용.
- Claude Desktop 은 `mcp-remote` 브리지, Claude Code 는 `--transport http` 로 바로 연결. 공식 SDK Client 로 listTools/callTool/listResources 동작 확인.

## D-012 운영자 대시보드
- 인증: 데모용 단일 비밀번호(`ADMIN_PASSWORD`, 기본 olpark2026) → httpOnly 쿠키(8시간). 실제 운영 시 기관 SSO로 교체.
- 만차 예상: 모델의 행사 규모별 시간대 점유 중앙값이 "연중 동시주차 98분위(추정 최대치)"의 95%를 넘는 시각. 주차면 수 공식 데이터가 없어 **추정치**임을 표기.
- 주차구역별: 혼잡도 이력에서 같은 요일유형의 '만차' 비율이 50% 이상인 첫 시간대. 공연장-주차구역 인접 매핑은 가정(`lib/data/venues.ts`).
- 인력 제안: 종료 후 10분 최대 출차 p90 100대당 1명(가정). 갱신 지연: '실시간' 데이터셋은 메타 수정일 기준 90일, 월간 45일, 반기 200일, 연간 400일 초과 시 표시.

## D-013 타 기관 데이터 (보조)
- 서울시 실시간 도시데이터: 공식 '서울시 주요 121장소 목록.xlsx'를 내려받아 확인한 결과 **올림픽공원(POI127)** 이 목록에 있어 대체 장소 없이 사용. 응답 필드는 sample 키 응답(LIVE_PPLTN_STTS, FCST_PPLTN)으로 확인. 홈 붐빔 카드·붐빔 캘린더 도구에 "LIVE" 혼잡을 덧붙임(한국체육산업개발 지수가 주, 서울시는 보조).
- 기상청 단기예보: 상세페이지에서 서비스 URL·요청변수·개발계정 트래픽(10,000/일) 확인. 격자는 기상청 LCC 변환식으로 계산(올림픽공원 62,126 / 검산: 서울시청 60,127). 키가 없으면 Open-Meteo 폴백(D-007).
- 지하철 실시간 도착: 별도 '실시간 지하철' 인증키(`SEOUL_SUBWAY_API_KEY`). sample 키로 응답을 확인할 수 없어(ERROR-336) 응답 필드는 **미확인**으로 두고 관대한 파서 + 실패 시 생략. 귀가 플랜은 가정 배차대기(4분)로 동작.
- TourAPI(선택)는 마감 일정상 제외.

## D-014 KCISA 키 구조: API별 키 + 공통 키 폴백 (2026-11-27)
- `KCISA_KEY_<데이터key 대문자>` → 없으면 `KCISA_API_KEY` → 둘 다 없으면 fixture + DATA_STATUS "키 없음" (`lib/data/keys.ts`).
- 실제 호출로 확인: 키가 API 단위로 묶여 있음(장미정보 키로 장미광장 호출 시 401). `roses`(장미정보) 를 새 키로 추가하고 기존 `trees` 를 대체.
- KCISA 응답은 **XML 로 받는다**: JSON 응답은 CDATA 필드(연계 데이터 DESCRIPTION 등)를 null 로 반환. 504 간헐 발생 → 2회 재시도, 429(5초당 1회) → 대기 후 재시도.

## D-015 data.go.kr 파일데이터 실시간화: odcloud 자동변환 API
- `https://api.odcloud.kr/api/{ID}/v1/{uddi}` 를 DATA_GO_KR_KEY 로 호출, Swagger 에서 최신 uddi 자동 선택. 정규화는 CSV 와 공용(`lib/data/fileNormalizers.ts`).
- 401(활용신청 안 된 데이터)·대용량은 월 1회 CSV 가공본(file)으로 폴백.

## D-016 연계 데이터 사용 범위
- 방문객이 주차대수×3/×5 와 100% 일치 → 추정치로 판단해 화면·모델에서 사용하지 않음(운영자 화면에 안내).
- 출차 모델: 입출차(inout) 원본이 최우선(키 미보유 → 합성 유지). 연계 데이터는 공연명·관람객수·공연 시간대·강수 결합에만 사용 → 2025 실제 공연일 136일·강수일로 학습.

## D-017 실시간 주차 혼잡률(추정)
- 분모: inout 실데이터가 있으면 동시주차 98분위, 없으면 연계 데이터 주차대수 연간 최대(4,359대). 임계값: 혼잡도 CSV 634건을 같은 시각 주차대수와 대조한 등급 중앙값의 중간점(혼잡 35%, 만차 44%).
- 캐시 2분, 점검(9999)·응답없음 시 마지막 정상값 + 상태 표시.

## D-018 실감형 3D·생태갤러리 사진
- 3D: 475MB COLLADA → trimesh 재질색 병합·quadric 간소화(35만 면) → gltf-transform `KHR_mesh_quantization` 7.9MB. 디코더가 필요 없는 양자화를 택함(meshopt/draco 는 디코더 추가 로딩 필요). `<model-viewer>` 로 공연 상세(`/events/[id]`)에서 버튼을 눌렀을 때만 로딩.
- 사진: 파일명 날짜는 등록일로 판단, 계절은 키워드 우선. WebP 1200px·200KB 이하. 원본은 git 제외.
- 실시간 API 스냅샷(`scripts/snapshot-live.ts`)을 data/processed 에 저장 → 장애 시 샘플 대신 마지막 실데이터로 폴백.

## D-019 챗봇 비용 절약 ($5 크레딧으로 오래 쓰기)
- 모델은 가장 싼 Claude Haiku 5.5(입력 $0.10, 출력 $0.50 / 100만 토큰), effort low 를 유지한다.
- **규칙 우선 라우팅**: 첫 질문이 의도 하나에만 걸리고 짧고(40자 이하) 비교·추천·조건 표현이 없으면 LLM 없이 규칙 기반으로 답한다(`isSimpleQuestion`). 같은 도구를 같은 방식으로 부르므로 데이터·카드는 동일하고, 문장만 도구 요약문이다. `CHAT_RULES_FIRST=0` 으로 끌 수 있다.
- **같은 질문 캐시**: 첫 질문이 같으면(공백·문장부호 무시, 같은 날·같은 언어) 10분간 LLM 응답을 재사용한다.
- **일일 예산**: 하루(KST) 추정 지출이 `CHAT_DAILY_BUDGET_USD`(기본 $0.15)를 넘으면 그날은 규칙 기반으로만 답한다 → $5 가 최소 약 33일. 응답 usage 로 단가를 곱해 추정한다.
- **호출당 토큰 축소**: 도구 결과는 LLM 에 4,000자까지만(카드에는 전체), 이전 대화는 최근 4턴·각 600자, 도구 왕복 최대 3회, max_tokens 1024. 시스템 프롬프트+도구 정의는 프롬프트 캐시(Haiku 5.5 최소 512토큰)로 재사용한다.
- 한계: 예산·캐시는 서버리스 인스턴스 메모리 기준이라 인스턴스마다 따로 센다. 최종 상한은 Claude Console 월 지출 한도로 건다. 크레딧 소진·키 오류·429 는 규칙 기반으로 자동 폴백한다(`fallbackReason`).
