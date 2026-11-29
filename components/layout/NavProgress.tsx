"use client";

import { useTranslations } from "next-intl";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { progressState, type NavTarget } from "@/lib/nav/progressState";

/**
 * 전역 상단 진행 표시줄 — 같은 사이트 안 링크를 누른 순간부터 새 화면(경로·검색어)이 뜰 때까지 얇은 막대를 보인다.
 * 외부 라이브러리 없이: 문서 전체 click(캡처)에서 내부 링크를 알아내 목표 주소를 기억하고, 현재 주소가 그 주소가 되면 끝낸다.
 * 상태는 렌더 중에 계산한다(lib/nav/progressState: 목표 없음 → idle, 현재 주소가 누른 시점 주소와 달라지면 done — 리다이렉트·쿼리 정규화·notFound 로
 * 다른 주소에 도착해도 끝난다 —, 아직 같으면 pending). 막대 모양은 globals.css .nav-progress(토큰만).
 * 스크린리더: 0.4초 넘게 걸릴 때만 "불러오고 있어요…"(common.loading)를 알린다. 20초가 지나면 포기한다(화면 전환이 막힌 게 아니므로).
 */
export function NavProgress() {
  const t = useTranslations("common");
  const pathname = usePathname();
  const search = useSearchParams();
  const here = `${pathname}?${search.toString()}`;
  const [target, setTarget] = useState<NavTarget | null>(null);
  const [slow, setSlow] = useState(false);
  const state = progressState(target, here);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
      const to = `${url.pathname}?${url.searchParams.toString()}`;
      const from = `${location.pathname}?${new URLSearchParams(location.search).toString()}`;
      if (to === from) return; // 같은 화면(해시 이동 등)
      setTarget({ from, to });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (state === "pending") {
      const slowId = setTimeout(() => setSlow(true), 400);
      const giveUp = setTimeout(() => {
        setTarget(null);
        setSlow(false);
      }, 20000);
      return () => {
        clearTimeout(slowId);
        clearTimeout(giveUp);
      };
    }
    if (state === "done") {
      const id = setTimeout(() => {
        setTarget(null);
        setSlow(false);
      }, 400);
      return () => clearTimeout(id);
    }
  }, [state]);

  return (
    <>
      <div className="nav-progress" data-nav-progress data-state={state} aria-hidden />
      {state === "pending" && slow && (
        <span role="status" className="sr-only">
          {t("loading")}
        </span>
      )}
    </>
  );
}
