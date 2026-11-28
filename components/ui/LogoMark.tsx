/**
 * 올팍메이트 표지(O·P 두 그루, D-052) — 머리말 등 화면 안에서 쓰는 인라인 SVG.
 * 색은 globals.css 의 --logo-* 변수라 다크 모드·고대비에서 자동으로 바뀐다. 이름 글자 옆에 쓰므로 장식(aria-hidden).
 */
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="20 32 166 146"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <circle
        cx="66"
        cy="92"
        r="38"
        style={{ fill: "none", stroke: "var(--logo-a)", strokeWidth: 22 }}
      />
      <rect
        x="62"
        y="128"
        width="8"
        height="40"
        rx="3"
        style={{ fill: "var(--logo-t)" }}
      />
      <rect
        x="112"
        y="40"
        width="22"
        height="128"
        rx="6"
        style={{ fill: "var(--logo-t)" }}
      />
      <path
        d="M123 40h22a36 36 0 0 1 0 72h-22"
        style={{ fill: "var(--logo-b)" }}
      />
      <path
        d="M123 51h22a25 25 0 0 1 0 50h-22z"
        style={{ fill: "var(--logo-a)" }}
      />
      <rect
        x="28"
        y="166"
        width="150"
        height="6"
        rx="3"
        style={{ fill: "var(--logo-g)" }}
      />
    </svg>
  );
}
