"use client";

import { usePathname } from "next/navigation";

/** 본문 폭: 정보가 많은 화면은 넓게(웹사이트형), 대화·캘린더·공연 상세처럼 읽는 화면은 읽기 좋은 폭 */
const NARROW = ["/chat", "/calendar", "/events/"];

export function PageWidth({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const narrow = NARROW.some((p) => path.startsWith(p));
  return (
    <div className={`mx-auto w-full ${narrow ? "max-w-3xl" : "max-w-6xl"}`}>
      {children}
    </div>
  );
}
