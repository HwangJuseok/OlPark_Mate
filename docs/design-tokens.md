# 디자인 토큰 (D-1)

토큰은 [`styles/tokens.css`](../styles/tokens.css) 한 파일에 있다. 컴포넌트는 하드코딩 값 대신 토큰(Tailwind 클래스 `text-ink-700`, `text-sm`, CSS 변수 `var(--line)` 등)을 쓴다.

## 방향
- **참고한 원칙**: 한 화면에 한 가지 일, 큰 제목 한 줄과 넓은 여백, 회색 배경 위 흰 카드와 큼직한 둥근 모서리, 모바일 하단 고정 주요 버튼 하나, 선택지는 바텀시트, 큰 숫자·작은 회색 설명, 짧고 부드러운 전환(`prefers-reduced-motion`이면 끔), PC는 가운데 정렬된 좁은 본문 폭.
- **쓰지 않은 것**: 다른 서비스의 디자인 시스템 컴포넌트·UI 키트·토큰 값, 그 회사의 서체·이모지·파란색·로고·화면 배치. 중립색은 아래처럼 올팍메이트가 새로 정한 값이다(예전 회색 값은 다른 서비스 회색을 따랐던 것이라 모두 바꿨다).
- **접근성 규칙은 KRDS(Korea Design System)를 따른다.** 본문 17px 기준 글자 체계(KRDS 표준형: "본문 폰트 크기는 최소 16px 이상 … Pretendard GOV는 17px을 기본 크기로"), WCAG AA 대비, 모든 조작 요소의 포커스 표시, 버튼·입력창·오류 안내 규칙.
  - KRDS 이용 조건(2026-11-30 확인, krds.go.kr 저작권 페이지): **공공누리 제1유형** — 상업·비상업 자유 이용, 변경·2차 저작 허용, **출처 표기 필수**("KRDS(Korea Design System)" 또는 제공 기관명). 이 저장소는 KRDS의 코드·컴포넌트를 복사하지 않고 접근성·글자 규칙만 따랐으며, README에 출처를 적는다.
- **정부 공식 사이트처럼 보이지 않게**: 정부 상징·공식 배너·태극 문양을 쓰지 않는다. 하단 "비공식 시연 서비스" 안내는 유지한다.
- **서체**: Pretendard(SIL Open Font License 1.1 — "글꼴 단독 판매를 제외한 모든 상업적 행위 및 수정, 재배포 가능", 저작권 표시 유지). npm 패키지 `pretendard` 1.3.9의 **동적 서브셋**(글자 범위별 92개 woff2)을 Next 빌드가 `/_next/static/media`로 복사해 **셀프 호스팅**한다. 화면에 쓰인 글자 범위의 파일만 내려받는다. Pretendard GOV(KRDS 표준 서체)가 아니라 원본 Pretendard를 쓴다.

## 토큰 표 (변경 전 → 후)

### 글자 크기(루트 17px, rem)
| 토큰 | 후 | 전(하드코딩) |
|---|---|---|
| `text-2xs` | 12px / 1rem | `text-[10px]`·`text-[11px]` (41곳) |
| `text-xs` | 13px / 1.1rem | `text-[12px]`·`text-[13px]`, Tailwind 기본 12px (37곳) |
| `text-sm` | 15px / 1.35rem | `text-[14px]`·`text-[15px]`, 기본 14px (19곳) |
| `text-base` | 17px / 1.6rem | 16px, `text-[17px]` |
| `text-lg` | 19px | 18px, `text-[19px]` |
| `text-xl` | 22px | 20px, `text-[20px]` |
| `text-2xl` | 26px | 24px, `text-[26px]` |
| `text-3xl` / `text-4xl` | 32px / 40px | 30px / 36px |
| 루트 `html` | 106.25%(17px), 글자 크게 125%(20px) | 100%(16px), 글자 크게 118.75%(19px) |

### 중립색(라이트 / 다크)
| 토큰 | 후 | 전 |
|---|---|---|
| 배경 `--bg` | #f4f6f8 / #121519 | #f2f4f6 / #17171c |
| 카드 `--card` | #ffffff / #1b1f25 | #ffffff / #202027 |
| 선 `--line`(=n-200) | #dde2e8 / #2b323b | #e5e8eb / #2c2c35 |
| 면 `ink-50` | #f4f6f8 / #262c34 | #f2f4f6 / #2c2c35 |
| 면 `ink-100` | #e7eaee / #333a44 | #e5e8eb / #3c3c47 |
| 보조 글자 `ink-600`(=muted) | #5a6572 / #a3abb5 | #5f6b78 / #9e9ea4 |
| `ink-700` | #45505c / #c5cbd3 | #4e5968 / #c3c3c6 |
| `ink-800` | #2d3744 / #e1e5ea | #333d4b / #e4e4e5 |
| 본문 `ink-900`·`--fg` | #151b22 / #f3f5f7 | #191f28 / #ffffff |
| 코드 블록 | `--code-bg` #151b22(다크 #0d1013) / `--code-fg` | #191f28 / #e5e8eb 하드코딩 |

### 브랜드·상태색(변경 없음, 올팍메이트 값)
`brand-50~700`(#edfaf2 … #097538, 다크 #13291c … #5ad98c), 주 버튼 `--color-brand-solid` #0c8541, 상태 `--ok` #0a7a3b · `--warn` #b45309 · `--bad` #c4261b(다크 #3ccf78 · #f5a524 · #ff7b72), 붐빔 5단계 `--heat-*`, 출처 점 `--dot-live` #22c55e · `--dot-saved` #1e3a8a · `--dot-fixture` #d97706(신규).

### 모서리·그림자·동작(신규)
| 토큰 | 값 |
|---|---|
| `--radius-card` | 1.25rem (기존) |
| `--radius-sheet` / `--radius-control` | 1.5rem / 0.75rem |
| `--shadow-card` / `--shadow-sheet` | 0 1px 2px + 0 8px 24px(5%) / 0 -8px 32px(18%) |
| `--dur-fast` / `--dur` / `--ease` | 150ms / 220ms / cubic-bezier(.2,.8,.2,1); `prefers-reduced-motion: reduce`면 0ms |

### 차트·지도 색
Recharts 선·축 색(`#1aab55`·`#f08c00`·`#6b7684`·`#8b95a1`·`#d92d20` 하드코딩) → `var(--brand-500)`·`var(--warn)`·`var(--muted)`·`var(--line)`·`var(--bad)`. 지도 표식 색은 지도 타일 위에서 일정한 대비가 필요해 `.olpark-pin-*`에 고정값을 둔다(다크·고대비 모드와 무관하게 타일은 밝은 지도).

## 대비 계산(WCAG 2.1 AA 기준 4.5:1)
| 조합 | 비율 |
|---|---|
| 라이트 보조 글자 #5a6572 / 배경 #f4f6f8 | 5.48:1 |
| 라이트 보조 글자 #5a6572 / 카드 #ffffff | 5.93:1 |
| 라이트 `ink-700` #45505c / 배경 | 7.59:1 |
| 흰 글자 / 주 버튼 #0c8541 | 4.72:1 |
| 다크 보조 글자 #a3abb5 / 카드 #1b1f25 | 7.13:1 |
| 다크 본문 #f3f5f7 / 카드 | 15.14:1 |
| 다크 초록 #4ad184 / 카드 | 8.46:1 |
| 다크 빨강 #ff7b72 / 카드 | 6.56:1 |

## 남은 하드코딩
- `components/seats/SeatScene.tsx`(three.js 3D 재질 색)와 `SeatExplorer.tsx` 배경 #0b0e1a — 3D 장면 색은 테마와 무관해 그대로 둔다.
- `app/layout.tsx` `themeColor`(브라우저 UI 색)는 메타데이터라 리터럴을 쓴다(라이트 #ffffff, 다크 #1b1f25 = `--card`).
