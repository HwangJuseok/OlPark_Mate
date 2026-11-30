"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { pathsUnderMore, TOP_NAV } from "@/lib/nav/items";
import { LinkPending } from "./LinkPending";

/** 넓은 화면(lg, 1024px 이상) 상단 내비게이션. 좁은 화면은 하단 탭(BottomTabs). 목록은 lib/nav/items.ts 한 곳 */
const LINKS = TOP_NAV;
const MORE_PATHS = pathsUnderMore(TOP_NAV).filter((p) => p !== "/more");

export function TopNav() {
  const t = useTranslations("nav");
  const path = usePathname();
  return (
    <nav aria-label="main-top" className="hidden shrink-0 lg:block">
      <ul className="flex items-center gap-1">
        {LINKS.map((l) => {
          const active =
            l.href === "/"
              ? path === "/"
              : path.startsWith(l.href) || (l.href === "/more" && MORE_PATHS.some((p) => path.startsWith(p)));
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`tap block rounded-lg px-3 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${active ? "bg-brand-50 text-brand-600" : "text-ink-700 hover:bg-ink-50 hover:text-ink-900"}`}
              >
                <LinkPending>{t(l.key)}</LinkPending>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
