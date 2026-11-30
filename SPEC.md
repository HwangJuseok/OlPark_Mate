OlPark Agent — 프로젝트 명세서 (SPEC)

2026년도 한국체육산업개발(주) 공공데이터 활용 경진대회 응모작 접수 마감: 2026-12-01(화) 18:00 → 11/30(월) 밤까지 배포된 데모 완성이 목표

0. 한 줄 요약

올림픽공원 공공데이터를 하나의 데이터 엔진으로 모으고, 이를 MCP 서버로 개방하여 ① 방문객(외국인 포함) AI 컨시어지, ② 공연 후 출차 예보, ③ 운영자 대시보드, ④ 주민 모드를 하나의 웹앱(PWA)으로 제공한다. "공공데이터 한 번 가공 → 관광객·시민·기관 모두에게 가치"가 핵심 메시지.

1. 심사 기준과 설계 원칙

심사 기준: 공공데이터 활용 우수성 / 구체성 / 독창성 / 실현가능성 / 공익성

활용 우수성: 한국체육산업개발 데이터를 20종 이상 실제로 연결한다. 모든 화면·답변에 "출처: 한국체육산업개발 ○○ 데이터" 배지를 표시한다.
독창성: MCP 서버로 외부 AI 에이전트(Claude, ChatGPT 등)도 같은 데이터를 쓸 수 있게 한다.
구체성: 240만 건 입출차 데이터 분석 기반 출차 예측(수치·그래프로 보여줌).
실현가능성: 무료 호스팅으로 2028년까지 운영 가능한 구조. LLM 키가 없어도 핵심 기능은 동작.
공익성: 다국어(ko/en/ja/zh), 모바일 우선, 접근성(대비·글자 크기).
2. 기술 스택 (변경 시 이유를 README에 기록)
Next.js (App Router) + TypeScript + Tailwind, PWA(manifest + service worker)
배포: Vercel 무료 플랜 (GitHub 연동)
데이터 캐시: 빌드/크론 시 가공한 JSON을 data/processed/에 저장 + API 라우트 revalidate 캐싱
대용량 분석(입출차 240만 건): scripts/ 의 오프라인 Node(또는 Python) 스크립트로 집계 → 작은 모델 JSON 생성
LLM: Anthropic API (claude-haiku-5-5, 비용 최소화), tool use로 MCP와 같은 도구 함수를 호출
MCP: @modelcontextprotocol/sdk, Streamable HTTP 엔드포인트 /api/mcp
차트: Recharts
다국어: next-intl (ko 기본, en/ja/zh)
테스트/스크린샷: Playwright
3. 데이터 계층 (가장 중요)
3.1 어댑터 규칙
데이터셋마다 lib/data/adapters/<name>.ts 하나. 공통 인터페이스: fetchLive() → normalize() → 캐시 실패 시 data/processed/<name>.json → 그것도 없으면 data/fixtures/<name>.json(샘플).
필드명을 추측하지 말 것. 구현 전에 data.go.kr 상세 페이지나 실제 응답/CSV 헤더를 확인하고, 확인한 스펙을 docs/datasets/<name>.md에 기록한다.
키가 아직 승인 안 된 API는 fixture로 먼저 개발하고 DATA_STATUS.md에 상태(live / file / fixture)를 표로 관리.
모든 정규화 데이터에 source: { dataset, provider, url, fetchedAt } 포함.
환경변수: DATA_GO_KR_KEY, SEOUL_OPEN_API_KEY, KMA_KEY(data.go.kr 키로 대체 가능), ANTHROPIC_API_KEY. .env.example 제공.
(2026-11-27 갱신) 문화데이터광장(KCISA) 키는 API마다 따로 발급 → KCISA_KEY_<데이터key 대문자>(예: rentals → KCISA_KEY_RENTALS), 없으면 공통 KCISA_API_KEY, 둘 다 없으면 fixture + DATA_STATUS "키 없음". data.go.kr 파일데이터 자동변환(odcloud)·기상청은 DATA_GO_KR_KEY 하나, 실시간 주차는 KSPONCO_PARKING_API_KEY.
3.2 데이터셋 목록 (한국체육산업개발)

S급 — 핵심

> 2026-12-01(D-082): 아래 처음 계획의 목록 가운데 posters(공연 포스터 정보) · tennis(테니스장 예약현황) · monthlyMembers(스포츠센터 월회원 이용현황)는 값을 받을 수 없어 활용 데이터에서 뺐다. 지금 쓰는 한국체육산업개발 데이터는 38종이다(lib/data/registry.ts, DATA_STATUS.md).

key	데이터	링크	용도
linked	올림픽공원 차량입출차·공연·날씨 연계 데이터	https://www.data.go.kr/data/15164822/openapi.do	출차/수요 예측 학습
inout	주차장 입출차 정보(2025, 약 240만 건)	https://www.data.go.kr/data/15159093 (상세페이지 확인)	공연 후 출차 패턴
parkingLive	실시간 주차현황	https://www.data.go.kr/data/15168686/openapi.do	실시간 안내
parkingCongestion	주차장 혼잡도(CSV)	https://www.data.go.kr/data/15164156/fileData.do	원활/혼잡/만차
eventsEn	영문 공연정보	https://www.data.go.kr/data/15149169/openapi.do	외국인 챗봇
events	올림픽공원 공연정보	https://www.data.go.kr/data/3037877/openapi.do	공연 일정
rentals	올림픽공원 대관정보	https://www.data.go.kr/data/15015212/openapi.do	붐빔 캘린더/운영자 예보
operations	올림픽공원 운영현황(입장객·주차장)	https://www.data.go.kr/data/3074924/openapi.do	연간·요일 패턴
lostItems	올림픽공원 및 미사경정공원 유실물	https://www.data.go.kr/data/15038496/openapi.do	유실물 찾기

A급 — 챗봇 지식·공원 코스

key	데이터	링크
faq	자주 묻는 질문정보	https://www.data.go.kr/data/15089962/fileData.do
notices	공지사항	https://www.data.go.kr/data/15100882/openapi.do
news	올팍소식	https://www.data.go.kr/data/15100884/openapi.do
posters	공연 포스터 정보	http://www.culture.go.kr/info/apiGuideB.do
roses	올림픽공원 장미정보(data.go.kr 명칭 수목정보)	https://www.data.go.kr/data/15024888/openapi.do
roseSquare	올림픽공원 장미광장	https://www.data.go.kr/data/15056986/openapi.do
ecoGallery	생태공원 갤러리	https://www.data.go.kr/data/15056581/openapi.do
photoGallery	포토 갤러리	https://www.data.go.kr/data/15058240/openapi.do
lawn	잔디시설정보	https://www.data.go.kr/ (15143220 상세페이지)
hotNews	올림픽공원 핫뉴스 정보	https://www.data.go.kr/data/15090715/fileData.do
ecoPhotos	생태공원 갤러리(비정형데이터, 사진)	원본 zip(2026-07-13) → public/gallery
realistic	올림픽공원 공연장 실감형 콘텐츠(3D)	https://www.data.go.kr/data/15127487/fileData.do

B급 — 주민 모드

key	데이터	링크
skating	올림픽공원 스케이트장 정보	https://www.data.go.kr/data/15056810/openapi.do
skatingEvents	스케이트장 이벤트	https://www.data.go.kr/data/15090719/fileData.do
tennis	테니스장 예약현황	https://www.ksponco.or.kr/online/main/monthlyApi.do
pool	올림픽수영장 정보	https://www.data.go.kr/data/15059528/openapi.do
poolCourses	올림픽수영장 강좌정보	https://www.data.go.kr/data/15101610/fileData.do
sportsCenter	올림픽공원 스포츠센터 정보(공지)	https://www.data.go.kr/data/15056513/openapi.do
sportsCourses	올림픽스포츠센터 강좌정보	https://www.data.go.kr/data/15110953/fileData.do
bundang / ilsan	분당·일산 스포츠센터 정보·강좌	15059479, 15118652 / 15059219, 15114776
sportsEvents	스포츠센터 이벤트	https://www.data.go.kr/data/15098997/fileData.do
soccer	올팍축구장 정보	https://www.data.go.kr/data/15057697/openapi.do
courses	올림픽공원 교육강좌정보	https://www.data.go.kr/data/15029122/openapi.do
library	올림픽공원(지샘터) 도서정보	https://www.data.go.kr/data/15008517/openapi.do
monthlyMembers	스포츠센터 월회원 이용현황	https://www.data.go.kr/data/15059122/openapi.do
monthlyParking	월별주차현황	https://www.data.go.kr/data/15131671/fileData.do

타 기관 (공동활용, 보조)

서울시 실시간 도시데이터(인구 혼잡·12시간 예측·교통·따릉이) — 먼저 121장소 목록에 '올림픽공원'이 있는지 확인. 없으면 가장 가까운 장소로 대체하고 문서에 기록.
기상청 단기예보(동네예보) API — 올림픽공원 격자 좌표
서울 지하철 실시간 도착정보 — 올림픽공원역(5·9호선), 몽촌토성역(8호선), 한성백제역(9호선)
한국관광공사 다국어 관광정보(TourAPI) — 주변 관광지·식당(선택)
4. 출차 예측 모델 (scripts/build-exit-model)
입력: data/raw/ 의 입출차 CSV + 연계 데이터 + 공연정보
공연 종료 시각 추정: 공연 시작 시각 + 장르별 평균 러닝타임(가정값은 문서화), 또는 출차 급증 시점에서 역추정
집계: (공연장, 요일유형, 공연 규모 추정치, 날씨[맑음/비], 종료 후 경과 분 0~120) → 10분 단위 출차 대수 분포(p50/p90)
대기시간 추정: 출차 대수 / 출구 처리용량(데이터에서 피크 처리량으로 추정) → "지금 출발 시 예상 대기 n분"
결과물: data/processed/exit-model.json (수 MB 이하), docs/model.md(방법, 가정, 검증 결과: 2025년 일부 기간 홀드아웃 MAE)
장기주차(출차일시 누락) 레코드는 제외하고 제외 건수를 품질 리포트에 반영
복잡한 ML보다 설명 가능한 통계 모델 우선 (심사위원에게 설명 가능해야 함)
5. 도구 레이어 = MCP 도구 = 챗봇 도구 (단일 구현)

lib/tools/ 에 구현하고 MCP 서버와 챗봇이 모두 이것을 호출한다. 각 도구 응답에 sources 포함.

get_events(date_from, date_to, lang) — 공연·행사(+포스터)
get_parking_status() — 실시간 주차 + 혼잡도
predict_exit_wait(venue, event_date, minutes_after_end) — 출차 예보
plan_trip_home(venue, mode: car|subway) — 귀가 플랜 비교(출차 대기 vs 지하철)
get_weather(date) — 기상 + 야외공연(88잔디마당·수변무대) 우천 경고
get_crowd_calendar(month) — 대관·공연·운영현황 기반 붐빔 캘린더
search_lost_items(query, date_from, lang) — 다국어 질의 → 한국어 키워드 변환 후 검색
search_faq(query) / get_notices(limit) / get_park_news()
suggest_park_course(minutes, season) — 수목·장미광장·갤러리·잔디 기반 산책 코스
get_local_sports(type: skating|tennis|pool|center|soccer|course|library)
get_ops_forecast(date) — 운영자용 주차장별 만차 예상시각·필요 인력 제안
get_data_quality_report() — 데이터 품질 진단
6. 화면 (모바일 우선, 하단 탭)
/ 홈 — 오늘의 공연, 주차 혼잡, 날씨, 붐빔 지수, "오늘의 한 줄 브리핑"(예: 대중교통 추천·겉옷 챙기세요)
/chat AI 컨시어지 — 다국어, 도구 호출 결과를 카드(공연·주차·코스·유실물)로 렌더, 답변마다 출처 배지
ANTHROPIC_API_KEY 없을 때: FAQ 검색 + 의도 분류 규칙 기반 폴백으로 동작
프롬프트 인젝션·주제 이탈 방지: 올림픽공원 관련 질문만 답변, 사용량 제한(IP당 분당 n회)
/exit 출차 예보 — 공연 선택 → 종료 후 시간별 예상 대기 그래프, "지금 vs 25분 뒤" 비교, 대기 중 산책 코스 추천
/calendar 붐빔 캘린더 — 월간 히트맵
/lost 유실물 찾기 — 다국어 검색
/local 주민 모드 — 스케이트장(겨울 시즌 강조), 테니스 빈 코트, 수영·스포츠센터 강좌, 축구장, 교육강좌, 도서
/admin 운영자 대시보드 (데모용 간단 패스워드)
행사일 수요 예보: 주차장별 만차 예상시각, 안내 인력·임시주차장 필요 시점 제안
운영현황 추이: 입장객·주차 월/요일 패턴
사후 리포트: 지난 행사 예측 vs 실제 비교 (2025 데이터로 시연)
데이터 품질 리포트: 결측(출차일시 누락 등), 데이터셋별 최종 수정일·갱신 지연, API 응답 상태
/developers — MCP 연결 방법(Claude Desktop/기타 클라이언트 설정 예시), 도구 목록, 활용 공공데이터 전체 목록과 연결 상태 표
7. 작업 순서 (각 단계 끝에 동작 확인 → git commit)

어떤 시점에 중단돼도 배포 가능한 상태를 유지할 것. 우선순위 순서:

프로젝트 스캐폴딩, 디자인 시스템(올림픽공원 톤: 네이비·오렌지), i18n, 하단 탭, Vercel 배포 설정
데이터 어댑터 S급 → fixture 포함, DATA_STATUS.md
도구 레이어 + 홈 + /chat(폴백 포함) + 출처 배지
출차 모델 스크립트 + /exit
MCP 서버 /api/mcp + /developers
/admin 대시보드 (수요 예보·운영현황·사후 리포트·품질 리포트)
A급 어댑터 → FAQ/공지 챗봇 지식, 산책 코스, 포스터
B급 어댑터 → /local, /calendar, /lost
타 기관 데이터(서울 실시간 도시데이터, 기상청, 지하철)
마무리: PWA, 접근성 점검, Playwright 스크린샷(screenshots/ — 기획서용, ko/en 각 화면), README
8. 산출물 (기획서 작성용)
README.md: 서비스 소개, 실행 방법, 배포 URL, 아키텍처 다이어그램(mermaid)
docs/datasets/: 데이터셋별 스펙·활용 방법 / DATA_STATUS.md: 활용 데이터 개수와 상태 표
docs/model.md: 출차 예측 방법·검증 결과
docs/ops-plan.md: 2028년까지 운영 계획 (무료 호스팅, LLM 비용 상한·폴백, 데이터 자동 갱신(Vercel Cron 또는 GitHub Actions), 장애 시 fixture 폴백)
docs/data-feedback.md: 개발 중 발견한 데이터 문제와 추가 개방 요청 의견 (기획서 5장용)
screenshots/
9. 금지·주의
API 키·개인정보를 커밋하지 말 것 (.gitignore 확인). 유실물 데이터에 개인정보가 있으면 마스킹.
존재 확인 안 된 데이터 필드·수치를 지어내지 말 것. 가정값은 문서에 "가정"으로 표시.
타 기관 데이터는 보조. 한국체육산업개발 데이터가 항상 주인공.