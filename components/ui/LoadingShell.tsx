"use client";

import { useTranslations } from "next-intl";

/**
 * 로딩 화면 틀 — 링크를 누른 순간 Next 가 loading.tsx 를 그릴 때 감싸는 상자.
 * 접근성: aria-busy, 스크린리더용 "불러오고 있어요…"(4개 언어, common.loading). 안쪽 스켈레톤은 aria-hidden.
 */
export function LoadingShell({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const t = useTranslations("common");
  return (
    <div role="status" aria-busy="true" aria-live="polite" data-loading-skeleton className={className}>
      <span className="sr-only">{t("loading")}</span>
      {children}
    </div>
  );
}
