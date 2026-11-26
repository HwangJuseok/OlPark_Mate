"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Icon, type IconName } from "@/components/ui/Icon";

const TABS: { href: string; key: string; icon: IconName }[] = [
  { href: "/", key: "home", icon: "home" },
  { href: "/chat", key: "chat", icon: "chat" },
  { href: "/exit", key: "exit", icon: "car" },
  { href: "/calendar", key: "calendar", icon: "calendar" },
  { href: "/more", key: "more", icon: "grid" },
];

const MORE_PATHS = ["/more", "/lost", "/local", "/admin", "/developers"];

export function BottomTabs() {
  const t = useTranslations("nav");
  const path = usePathname();
  return (
    <nav
      aria-label="main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--line)] bg-[var(--card)] pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-3xl grid-cols-5">
        {TABS.map((tab) => {
          const active =
            tab.href === "/" ? path === "/" : tab.href === "/more" ? MORE_PATHS.some((p) => path.startsWith(p)) : path.startsWith(tab.href);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                  active ? "text-orange-600" : "muted"
                }`}
              >
                <Icon name={tab.icon} className="h-6 w-6" />
                {t(tab.key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
