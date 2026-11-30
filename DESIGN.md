---
name: 올팍메이트 (OlPark Mate)
description: 올림픽공원 공공데이터를 한데 모아 공연 날 오는 길·주차·출차·좌석·산책·생활체육을 묻고 바로 답을 받는 4개 언어 웹 서비스
colors:
  brand-green: "#1aab55"
  brand-solid: "#0c8541"
  brand-deep: "#097538"
  brand-mist: "#edfaf2"
  brand-tint: "#d3f3df"
  page-bg: "#f4f6f8"
  card: "#ffffff"
  line: "#dde2e8"
  surface-50: "#f4f6f8"
  surface-100: "#e7eaee"
  ink-muted: "#5a6572"
  ink-700: "#45505c"
  ink-800: "#2d3744"
  ink: "#151b22"
  ok: "#0a7a3b"
  warn: "#b45309"
  bad: "#c4261b"
  dot-live: "#22c55e"
  dot-saved: "#1e3a8a"
  dot-fixture: "#d97706"
  hc-bg: "#000000"
  hc-fg: "#ffffff"
  hc-accent: "#ffd400"
  pin-start: "#1d4ed8"
  pin-venue: "#b91c1c"
  pin-elevator: "#334155"
  pin-lift: "#6d28d9"
typography:
  display:
    fontFamily: "Pretendard Variable, Pretendard, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui, sans-serif"
    fontSize: "2.3529rem"
    fontWeight: 700
    lineHeight: 1.17
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Pretendard Variable, Pretendard, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui, sans-serif"
    fontSize: "1.5294rem"
    fontWeight: 700
    lineHeight: 1.31
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Pretendard Variable, Pretendard, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.6
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Pretendard Variable, Pretendard, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Pretendard Variable, Pretendard, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui, sans-serif"
    fontSize: "0.7647rem"
    fontWeight: 600
    lineHeight: 1.44
rounded:
  control: "0.75rem"
  card: "1.25rem"
  sheet: "1.5rem"
  pill: "9999px"
  sm: "0.5rem"
  pin: "6px"
spacing:
  xs: "0.25rem"
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1.25rem"
  xl: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.brand-solid}"
    textColor: "{colors.card}"
    rounded: "{rounded.control}"
    padding: "0.625rem 1rem"
    typography: "{typography.label}"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "1.25rem"
  chip:
    backgroundColor: "{colors.surface-50}"
    textColor: "{colors.ink-800}"
    rounded: "9999px"
    padding: "0.375rem 0.75rem"
  chip-on:
    backgroundColor: "{colors.brand-mist}"
    textColor: "{colors.brand-deep}"
    rounded: "9999px"
    padding: "0.375rem 0.75rem"
  tab-link:
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    padding: "0.5rem 0"
  tab-link-active:
    textColor: "{colors.brand-deep}"
    typography: "{typography.label}"
    padding: "0.5rem 0"
---

# Design System: 올팍메이트

이 문서는 `styles/tokens.css`(토큰의 원본)와 `docs/design-tokens.md`(변경 전→후 표, 대비 계산)를 그대로 옮겨 적은 것이에요. 값이 다르면 `styles/tokens.css`가 맞아요.

## Overview

**Creative North Star: "잔디 위 안내판 (The Park Signpost)"**

올림픽공원 잔디밭에 서 있는 안내판처럼, 한 화면에 한 가지 일만 큰 글씨로 말하고 나머지는 작은 회색 설명으로 물러나요. 회색 바탕 위 흰 카드, 큼직한 둥근 모서리, 넓은 여백, 큰 숫자 하나와 그 아래 작은 설명이 기본 리듬이에요. 말투는 전부 해요체이고, 선택지는 바텀시트로 올라와요. 모바일은 하단에 떠 있는 탭 막대와 주요 버튼 하나, PC는 가운데 정렬된 좁은 본문 폭(최대 72rem, 읽는 화면은 48rem)이에요.

색은 올림픽공원 잔디·숲의 초록 한 가지가 주인공이고, 중립색은 차가운 회색으로 올팍메이트가 새로 정한 값이에요(다른 서비스의 디자인 시스템 토큰·UI 키트·서체·로고·배치는 쓰지 않아요). 접근성 규칙은 KRDS(Korea Design System, 공공누리 1유형·출처 표기)를 따라 본문 17px 기준 글자 체계, WCAG 2.1 AA 대비, 모든 조작 요소의 포커스 표시를 지켜요. 정부 상징·공식 배너·태극 문양은 쓰지 않고, 하단에 '비공식 시연 서비스' 안내를 둬요.

**Key Characteristics:**
- 한 화면 한 가지 일: 큰 제목 한 줄 + 주요 버튼 하나(모바일은 하단 고정)
- 회색 바탕(#f4f6f8) 위 흰 카드(#ffffff), 테두리 없음, 모서리 1.25rem
- 초록 한 가지 강조색, 상태색(ok·warn·bad)과 출처 점(실시간·저장본·예시)만 예외
- Pretendard 17px 본문, rem 기반이라 '글자 크게'(20px) 설정과 함께 커짐
- 다크·고대비 모드는 시스템 설정이 아니라 상단 버튼(html.dark / html.hc)으로 켜요
- 불확실성은 숨기지 않아요: '예상', '가정값', '저장본', '예시' 표시가 디자인의 일부예요

## Colors

초록 하나와 차가운 회색 단계, 그리고 뜻이 고정된 상태색으로만 이뤄져요.

### Primary
- **잔디 초록 Brand Green** (#1aab55, `--brand-500`): 아이콘·차트 선·진행 표시줄·활성 탭의 강조색이에요. 글자색으로는 쓰지 않아요(흰 바탕 대비 부족).
- **버튼 초록 Brand Solid** (#0c8541, `--color-brand-solid`): 흰 글자를 올리는 주 버튼·행동 문구 카드 바탕이에요(흰 글자 대비 4.72:1).
- **깊은 초록 Brand Deep** (#097538, `--brand-700`): 초록 글자·링크·선택된 칩 글자예요(라이트 배경 위 AA 통과).
- **옅은 초록 Brand Mist / Tint** (#edfaf2 / #d3f3df): 요약 카드 바탕, 선택된 칩·활성 탭 바탕, 붐빔 0단계예요.

### Neutral
- **바탕 Page Background** (#f4f6f8, `--bg` = n-50): 화면 바탕이자 카드 안의 한 단계 낮은 면(`bg-ink-50`)이에요.
- **카드 Card** (#ffffff, `--card`): 모든 카드·시트·입력창 바탕이에요. 다크는 #1b1f25.
- **선 Line** (#dde2e8, `--line` = n-200): 구분선·입력창 테두리·탭 막대 테두리예요.
- **면 Surface 100** (#e7eaee, n-100): 눌림·hover 면, 스켈레톤의 진한 쪽이에요.
- **보조 글자 Muted** (#5a6572, n-600, `.muted`): 출처·설명·단위예요. 바탕 위 5.48:1, 카드 위 5.93:1.
- **본문 보조 Ink 700 / 800** (#45505c / #2d3744): 카드 안 본문·강조 설명이에요.
- **본문 Ink** (#151b22, n-900, `--fg`): 제목·본문·큰 숫자예요.

### 고대비 모드 색
- **고대비 바탕·글자·강조** (#000000 / #ffffff / #ffd400, `html.hc`): 사용자가 켜는 고대비 모드에서만 쓰는 세 가지 값이에요. 모든 면에 흰 테두리, 주 버튼과 진행 표시줄은 노랑이에요.

### 지도 핀(고정값)
- **출발 ● / 공연장 ★ / 엘리베이터 EV / 리프트 LIFT** (#1d4ed8 / #b91c1c / #334155 / #6d28d9, `.olpark-pin-*`): 밝은 OSM 타일 위에서 일정한 대비가 필요해 테마와 무관하게 고정한 값이에요(`docs/design-tokens.md`). 지도 밖에서는 쓰지 않아요.

### 상태색과 출처 점
- **ok / warn / bad** (#0a7a3b / #b45309 / #c4261b): 주차 원활·붐빔·만차, 경고 상자, 오류 안내에만 써요. 바탕은 `--ok-bg` #e6f6ec · `--warn-bg` #fff4e0 · `--bad-bg` #fdecea.
- **출처 점** 실시간 #22c55e · 저장본 #1e3a8a · 예시 #d97706: 모든 화면 맨 아래 '데이터 출처'와 카드의 SourceBadge에서 데이터 상태를 뜻해요. 뜻을 바꾸거나 장식으로 쓰지 않아요.
- **붐빔 5단계** `--heat-0..4` (#edfaf2 → #22ab5c): 붐빔 캘린더 칸 바탕. 글자는 모든 칸에서 같은 색(#151b22, 대비 5.6~15.4:1)이고 값은 글자 라벨로도 제공해요.

### Named Rules
**The Green Means Recommended Rule.** 선택지를 나란히 보여 줄 때 옅은 초록 바탕(`brand-50`)과 초록 글자는 "추천·더 나은 쪽" 하나에만 써요. 추천을 정하는 계산(도구 출력)과 반대로 칠하지 않아요(D-076 E2). 붐빔 캘린더의 초록 램프(`--heat-*`)는 양을 나타내는 예외이고, 이 둘을 섞지 않아요.
**The One Green Rule.** 강조색은 초록 하나예요. 새 색을 더하지 않고, 뜻이 있는 상태색(ok·warn·bad)과 출처 점만 예외예요.
**The Honest Dot Rule.** 출처 점의 색은 실제로 쓴 데이터 모드(실시간·저장본·예시)를 그대로 보여요. 디자인을 위해 바꾸지 않아요.
**The Theme Switch Rule.** 다크(#121519 바탕·#1b1f25 카드)와 고대비(검정 바탕·흰 글자·노랑 #ffd400 강조·모든 면에 흰 테두리)는 토큰만 바꿔 켜져요. 컴포넌트에 색 값을 직접 쓰지 않아요. 예외는 3D 좌석 장면과 지도 핀(타일 위 대비 고정)뿐이에요.

## Typography

**Display Font:** Pretendard Variable (Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, system-ui 순 대체)
**Body Font:** 같은 서체
**Label/Mono Font:** 코드 블록만 시스템 모노스페이스(`--code-bg` #151b22 위 `--code-fg`)

**Character:** 한 서체, 두 굵기(400·700)만 써서 조용하고 또렷해요. Pretendard(SIL OFL 1.1)는 npm 동적 서브셋을 셀프 호스팅해요. KRDS 표준 서체인 Pretendard GOV가 아니라 원본 Pretendard예요.

### Hierarchy
루트 17px(html 106.25%), '글자 크게'면 20px(125%). 모든 크기는 rem이라 함께 커져요.
- **Display** (700, 40px / `--text-4xl`, 2.75rem): 가장 큰 숫자(실시간 주차 대수, 대기 시간).
- **큰 숫자** (700, 32px / `--text-3xl`): 카드 안 큰 수치.
- **Headline** (700, 26px / `--text-2xl`, 2rem): 화면 제목(PageTitle)·행동 문구 제목.
- **카드 제목** (700, 22px / `--text-xl`): 요약 카드 머리글. 일반 카드 제목(h2)은 17px 700이에요.
- **Body** (400, 17px / `--text-base`, 1.6rem): 본문. 줄 길이는 읽는 화면에서 48rem 폭으로 제한해요.
- **작은 본문·버튼** (600, 15px / `--text-sm`, 1.35rem).
- **Label** (600, 13px / `--text-xs`, 1.1rem): 보조 설명·출처·칩. 범례·각주는 12px(`--text-2xs`)이고 이것이 가장 작은 글자예요.

### Named Rules
**The 17px Floor Rule.** 본문은 17px, 어떤 글자도 12px 아래로 내려가지 않아요(KRDS 본문 최소 16px 기준 이상).
**The Two Weights Rule.** 굵기는 400과 600/700만 써요. 위계는 크기와 색(본문 ↔ 보조 회색)으로 만들어요.

## Layout

- 회색 바탕 위 카드가 세로로 쌓여요. 카드 사이 간격 0.75rem(모바일) / 1rem(lg). 카드 안쪽 여백 1.25rem, 넓은 화면 요약 카드는 1.5rem.
- 본문 폭: 정보가 많은 화면 72rem(`max-w-6xl`), 대화 56rem(`max-w-4xl`), 캘린더·공연 상세 48rem(`max-w-3xl`). 좌우 여백 1rem(모바일) / 1.5rem(lg).
- 홈 격자: 1열 → sm 2열 → lg 3열. lg에서는 왼쪽 2칸(요약·공연·공지·바로가기)과 오른쪽 1칸(날씨·주차·붐빔)이 서로 높이를 맞추지 않고 따로 쌓여요. 좁은 화면은 order로 요약→공연→주차→날씨→붐빔→바로가기→공지 순서예요.
- 모바일 하단에 떠 있는 탭 막대 5칸(홈·AI 도우미·출차 예보·붐빔 캘린더·더보기), 안전 영역 패딩. lg 이상은 상단 바에 가로 내비게이션.
- 간격 척도는 Tailwind 기본 0.25rem 단위를 쓰고, 자주 쓰는 단계는 0.25 / 0.5 / 0.75 / 1.25 / 1.5rem이에요.
- 선택지는 바텀시트(`dialog.sheet`, 모서리 1.5rem, 그림자 `--shadow-sheet`)로 올라와요.

## Elevation & Depth

평평함이 기본이에요. 깊이는 색 단계(바탕 #f4f6f8 → 카드 #ffffff → 카드 안 면 #f4f6f8)로 만들고, 그림자는 두 가지만 써요.

### Shadow Vocabulary
- **카드 그림자** (`box-shadow: 0 1px 2px rgba(21,27,34,.05), 0 8px 24px rgba(21,27,34,.05)`, `--shadow-card`): '내 공연' 여정 카드처럼 화면에서 하나뿐인 주인공 카드에만.
- **시트 그림자** (`box-shadow: 0 -8px 32px rgba(21,27,34,.18)`, `--shadow-sheet`): 바텀시트.
- 하단 탭 막대는 `0 8px 24px rgb(0 0 0 / .12)`로 떠 있어요.

### Named Rules
**The Flat Card Rule.** 보통 카드는 그림자도 테두리도 없어요(고대비 모드에서만 흰 2px 테두리). 깊이가 필요하면 면 색 단계를 먼저 써요.

## Shapes

- 카드 1.25rem, 바텀시트 1.5rem(위쪽만), 조작 요소(버튼·입력창·스켈레톤) 0.75rem, 칩·탭 활성 배경·월 이동 버튼은 완전한 원(9999px).
- 테두리는 입력창·탭 막대·구분선에만 `--line` 1px. 카드에는 테두리가 없어요.
- 아이콘은 한 벌(`components/ui/Icon`), 제목 앞에 하나만, 크기 1.25rem(제목)·1.5rem(탭).

## Components

### Buttons
- **Shape:** 조작 모서리 0.75rem(`rounded-xl`), 높이 2.5~2.75rem.
- **Primary (`.btn-primary`):** 버튼 초록(#0c8541) 바탕, 흰 글자 15px 600, 안쪽 여백 0.625rem 1rem. 행동 문구 카드 위에서는 반대로 흰 바탕에 `text-brand-solid` 글자예요.
- **Hover / Focus / Active:** hover는 살짝 어둡게, 포커스는 브라우저 기본 고리 유지(끄지 않음), 눌림(`:active`)은 밝기 0.94. 동작 시간은 `--dur-fast` 150ms / `--dur` 220ms, `--ease` cubic-bezier(.2,.8,.2,1). `prefers-reduced-motion`이면 0ms.
- **Secondary:** 초록 글자 링크(15px 600, 밑줄은 hover 때) 또는 `bg-ink-50` 면 버튼.

### Chips (`.chip` / `.chip-on`, `.toggle-on`)
- **Style:** 완전한 원, `bg-ink-50` 면, 15px 글자, 아이콘 1rem.
- **State:** 선택되면 옅은 초록 바탕 + 깊은 초록 글자(`aria-pressed` / `aria-current`와 함께).

### Cards / Containers (`.card`, `components/ui/Card`)
- **Corner Style:** 1.25rem. **Background:** 카드 흰색(다크 #1b1f25). **Shadow:** 없음(주인공 카드만 `--shadow-card`). **Border:** 없음(고대비 모드 흰 2px). **Internal Padding:** 1.25rem. 제목은 h2 17px 700 + 아이콘 하나, 제목 아래 0.75rem.
- 카드 아래에는 `SourceBadge`(출처 이름 + 상태 점)와 필요하면 `FixtureNotice`('예시 데이터' 안내)가 붙어요.

### Inputs / Fields
- **Style:** `--line` 1px 테두리, 카드 바탕, 모서리 0.5~0.75rem, 안쪽 여백 0.5rem 0.75rem, 글자 15~17px.
- **Focus:** 브라우저 포커스 고리 유지. **Label:** 보이는 라벨 또는 `sr-only` 라벨 + placeholder.

### Navigation
- **하단 탭(BottomTabs):** 떠 있는 둥근 막대(2xl 모서리, `--line` 테두리, 카드 바탕), 5칸 격자, 아이콘 1.5rem + 12px 600 글자. 활성은 깊은 초록, 비활성은 보조 회색. `aria-current="page"`.
- **상단 내비(TopNav, lg):** 15px 600 글자, 활성은 옅은 초록 바탕 + 초록 글자, hover는 `bg-ink-50`.
- **눌림 상태(D-073):** 누르는 순간 `useLinkStatus`로 글자가 흐려지고(`.nav-pending`, 불투명도 .55), `.tap:active`는 불투명도 .7.

### Loading states (D-073)
- **스켈레톤(`.skeleton`, `components/ui/Skeleton`):** 실제 화면과 같은 자리·크기의 회색 면. `ink-100 → ink-50 → ink-100` 가로 반짝임 1.4초, 모서리 0.75rem. `prefers-reduced-motion`이면 멈추고, 고대비 모드는 검정 면 + 흰 1px 테두리. 라우트마다 `loading.tsx`가 있어 링크를 누른 즉시 떠요(측정 17~42ms).
- **로딩 틀(`LoadingShell`):** `role="status" aria-busy="true" aria-live="polite"` + 스크린리더용 "불러오고 있어요…"(4개 언어). 스켈레톤 조각은 `aria-hidden`.
- **상단 진행 표시줄(`NavProgress`, `.nav-progress`):** 화면 맨 위 3px 초록 막대. 누른 순간 15%에서 시작해 8초 동안 80%까지, 도착하면 100%로 채우고 사라져요(`--dur-fast`/`--dur`). `prefers-reduced-motion`이면 애니메이션 없이 80%로 바로. 고대비 모드는 노랑. 0.4초 넘게 걸릴 때만 스크린리더에 알려요.

### Signature: 요약 카드와 큰 숫자
옅은 초록(#edfaf2) 바탕 카드에 '오늘 요약 · 날짜'(13px 600 초록 글자) → 한 문장 제목(22~26px 700) → 아이콘이 붙은 짧은 줄 2~3개. 수치 카드는 큰 숫자(32~40px 700) 아래 작은 회색 설명 한 줄이에요.

## Loading, empty and broken content

- **빈·깨진 이미지**: 주소가 없거나 불러오기에 실패한 썸네일·사진은 회색 상자를 남기지 않고 그 자리를 접어요(`components/ui/Thumb`, 실패 시 아무것도 그리지 않음). 모든 화면이 같은 규칙이에요(D-076 H4·E16).
- **터치 영역**: 모든 조작 요소는 WCAG 2.5.8 최소 24×24px을 만족하고, 가능하면 44px이에요. 보이는 모양을 바꾸지 않을 때는 안쪽 여백(`py-1`·`-my-1`)으로 누르는 영역만 넓혀요(D-076 H14·D4). 헤더 아이콘 버튼 38px, 캘린더 칸 39px은 24px 기준을 넘고 간격이 있어 그대로 두었어요.
- **상태 요약 먼저**: 목록이 "찾을 수 있는 것이 없다"는 뜻이면 머리글에서 먼저 말해요(유실물 "N개 중 M개 보관 중", D-076 L1).

## Do's and Don'ts

### Do:
- **Do** 한 화면에 한 가지 일만 두고, 주요 버튼은 하나만(모바일은 하단 고정)이에요.
- **Do** 색·글자 크기·모서리·그림자·동작 시간은 `styles/tokens.css` 토큰(Tailwind 클래스 `text-ink-700`, `text-sm`, CSS 변수 `var(--line)`)만 써요.
- **Do** 모든 문구는 해요체로, 불확실한 값에는 '예상'·'가정값'·'저장본'·'예시'를 붙여요.
- **Do** 카드 아래 출처(SourceBadge)와 상태 점을 유지하고, 4개 언어 messages를 함께 고쳐요.
- **Do** 조작 요소에는 보이는 포커스 표시와 접근 가능한 이름을 두고, 터치 영역은 최소 24px(WCAG 2.5.8), 가능하면 44px로 해요.
- **Do** 외국어 화면에서 규칙으로 바꿀 수 있는 값(요일·연령·가격·상태 단계)은 바꾸고, 자유 텍스트는 원문 그대로 두되 "원문(한국어)"를 붙여요. 지어내지 않아요.
- **Do** 동작은 짧게(150~220ms), `prefers-reduced-motion`이면 꺼요.

### Don't:
- **Don't** 새 색·새 서체·새 컴포넌트를 더하지 않아요. 다른 서비스의 디자인 시스템 토큰 값·UI 키트·전용 서체·이모지 세트를 쓰지 않아요.
- **Don't** 정부 상징·공식 배너·태극 문양을 쓰지 않아요(비공식 시연 서비스).
- **Don't** 12px보다 작은 글자, 4.5:1 미만 대비, 테두리 있는 보통 카드, 카드 안에 또 카드를 두지 않아요(면 색 단계와 구분선로 나눠요).
- **Don't** 출처 점의 색 뜻을 바꾸거나 장식으로 쓰지 않아요.
- **Don't** 수치·출처 같은 사실 내용을 디자인을 위해 바꾸지 않아요.
