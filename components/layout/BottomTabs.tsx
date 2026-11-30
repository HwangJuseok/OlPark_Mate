"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";
import { BOTTOM_TABS, pathsUnderMore } from "@/lib/nav/items";
import { LinkPending } from "./LinkPending";

const MORE_PATHS = pathsUnderMore(BOTTOM_TABS);

export function BottomTabs() {
  const t = useTranslations("nav");
  const path = usePathname();
  return (
    <nav
      aria-label="main"
      className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] lg:hidden"
    >
      {/* 플로팅 탭바: 화면 하단에 떠 있는 둥근 막대 (탭 5개) */}
      <ul className="mx-auto grid max-w-md grid-cols-5 rounded-2xl border border-[var(--line)] bg-[var(--card)] px-1 shadow-[0_8px_24px_rgb(0_0_0/0.12)]">
        {BOTTOM_TABS.map((tab) => {
          const active =
            tab.href === "/"
              ? path === "/"
              : tab.href === "/more"
                ? MORE_PATHS.some((p) => path.startsWith(p))
                : path.startsWith(tab.href);
          // 하단 탭 전용 짧은 이름(F-17): 좁은 화면에서 "Exit Forecast" 같은 긴 이름이 두 줄로 깨지지 않게. 화면 제목·상단 메뉴는 원래 이름 그대로
          const short = t.has(`short.${tab.key}`) ? t(`short.${tab.key}`) : t(tab.key);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                // 짧은 이름이 원래 이름 안에 들어 있을 때만 원래 이름을 접근성 이름으로 준다(보이는 글자가 이름에 포함돼야 한다 — WCAG 2.5.3)
                aria-label={short !== t(tab.key) && t(tab.key).includes(short) ? t(tab.key) : undefined}
                className={`tap block py-2 text-2xs font-semibold ${
                  active ? "text-brand-600" : "text-ink-600"
                }`}
              >
                <LinkPending className="flex flex-col items-center gap-0.5">
                  <Icon name={tab.icon} className="h-6 w-6" />
                  <span className="max-w-full truncate whitespace-nowrap px-0.5">{short}</span>
                </LinkPending>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
