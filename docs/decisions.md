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
