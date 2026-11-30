"use client";

import { Icon, type IconName } from "./Icon";

/**
 * 켜고 끄는 스위치(F-16, D-082) — 기본 체크박스와 ♿ 이모지를 대신한다. "계단 없는 길로 안내"(홈·여정·지도 패널)와
 * 공영주차장 창의 "장애인 전용 주차구역 있는 곳만"이 같은 컴포넌트를 쓴다.
 *  - role="switch" + aria-checked, Space·Enter 로 전환(button 기본 동작), 누르는 영역 44px 이상
 *  - 켜짐은 색만으로 알리지 않는다: 손잡이 위치 + 면 색 + (화면 읽기 프로그램에는 aria-checked)
 *  - tone "brand": 초록 면(홈 '공연 보러 가요') 위 — 꺼짐은 흰 테두리, 켜짐은 흰 면
 *    tone "card": 흰 카드 위 — 꺼짐은 회색 테두리, 켜짐은 연한 초록 면(.chip-on, 다크·고대비 대응 포함)
 *  - 색·모서리는 토큰만 쓴다(styles/tokens.css)
 */
export function Switch({
  checked,
  onChange,
  label,
  icon,
  tone = "card",
  size = "md",
  className = "",
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: React.ReactNode;
  icon?: IconName;
  tone?: "card" | "brand";
  size?: "md" | "lg";
  className?: string;
}) {
  const box =
    tone === "brand"
      ? checked
        ? "border-white bg-white text-brand-solid"
        : "border-white bg-transparent text-white hover:bg-black/10" // 꺼짐: 초록 면 그대로(흰 글자 대비 4.7:1). 반투명 흰 면을 깔면 대비가 4.5:1 아래로 떨어진다(axe)
      : checked
        ? "chip-on border-[var(--brand-400)]"
        : "border-[var(--line)] bg-[var(--card)] text-ink-800 hover:bg-ink-50";
  const track = checked ? "toggle-on" : tone === "brand" ? "bg-white/35" : "bg-ink-200";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`tap inline-flex min-h-11 items-center gap-2.5 rounded-xl border text-left font-semibold transition-colors ${size === "lg" ? "px-4 py-3 text-base" : "px-3 py-2 text-sm"} ${box} ${className}`}
    >
      {icon && <Icon name={icon} className="h-5 w-5 shrink-0" />}
      <span className="min-w-0 flex-1 leading-snug">{label}</span>
      <span aria-hidden className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${track}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow ring-1 ring-black/15 transition-all ${checked ? "left-[1.375rem]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

/** "계단 없는 길로 안내" 스위치에 쓰는 아이콘 이름(앱의 선 아이콘 — components/ui/Icon) */
export const STEP_FREE_ICON: IconName = "access";
