"use client";

import { useId, useState } from "react";
import { Icon } from "./Icon";

/**
 * '자세히' 접기(2026-12-01 정돈) — 홈 카드(날씨·붐빔·주차)가 같은 모양·동작으로 쓴다.
 * 버튼(aria-expanded · aria-controls)을 누르면 아래 내용이 열리고 닫힌다. 높이 44px, 키보드 포커스는 전역 :focus-visible.
 * 장식 동작(회전 애니메이션 등)은 넣지 않는다.
 */
export function Fold({ label, children, className = "mt-2" }: { label: string; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="tap inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-700"
      >
        {label}
        <Icon name="chevronRight" className={`h-4 w-4 ${open ? "rotate-90" : ""}`} />
      </button>
      <div id={id} hidden={!open}>
        {children}
      </div>
    </div>
  );
}
