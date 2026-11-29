"use client";

import { useLinkStatus } from "next/link";

/** Link 안에서 쓰는 눌림 상태 — 누른 순간(useLinkStatus pending) 글자를 흐리게 해 "눌렸다"를 바로 보인다 */
export function LinkPending({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <span data-pending={pending || undefined} className={`${className} ${pending ? "nav-pending" : ""}`}>
      {children}
    </span>
  );
}
