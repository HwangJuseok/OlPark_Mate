"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Icon, type IconName } from "@/components/ui/Icon";
import { LinkPending } from "./LinkPending";

const TABS: { href: string; key: string; icon: IconName }[] = [
  { href: "/", key: "home", icon: "home" },
  { href: "/chat", key: "chat", icon: "chat" },
  { href: "/exit", key: "exit", icon: "car" },
  { href: "/calendar", key: "calendar", icon: "calendar" },
  { href: "/more", key: "more", icon: "grid" },
];

const MORE_PATHS = ["/more", "/lost", "/local", "/seats", "/admin", "/developers"];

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
        {TABS.map((tab) => {
          const active =
            tab.href === "/"
              ? path === "/"
              : tab.href === "/more"
                ? MORE_PATHS.some((p) => path.startsWith(p))
                : path.startsWith(tab.href);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`tap block py-2 text-2xs font-semibold ${
                  active ? "text-brand-600" : "text-ink-600"
                }`}
              >
                <LinkPending className="flex flex-col items-center gap-0.5">
                  <Icon name={tab.icon} className="h-6 w-6" />
                  {t(tab.key)}
                </LinkPending>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
