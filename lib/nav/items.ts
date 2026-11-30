/**
 * 내비게이션 한 곳 정의(F-02, D-082) — 상단 메뉴(lg 이상), 하단 탭(lg 미만), 더보기 화면이 모두 이 목록에서 계산한다.
 * 더보기 화면은 "그 화면 크기의 내비게이션에 없는 기능만" 보여 준다: PC 는 상단 메뉴에 없는 것, 모바일은 하단 탭에 없는 것.
 * 메뉴에 항목을 넣거나 빼면 더보기 타일과 '더보기' 탭의 활성 표시가 함께 바뀐다(따로 고칠 목록이 없다).
 */
import type { IconName } from "@/components/ui/Icon";

export interface NavItem {
  href: string;
  /** messages 의 nav.<key> */
  key: string;
  icon: IconName;
}

const HOME: NavItem = { href: "/", key: "home", icon: "home" };
const MORE: NavItem = { href: "/more", key: "more", icon: "grid" };

/** 기능 화면 전체(홈·더보기 제외). 순서 = 더보기 타일 순서: 유실물을 맨 앞에(D-076 M1) */
export const FEATURES: NavItem[] = [
  { href: "/lost", key: "lost", icon: "bag" },
  { href: "/chat", key: "chat", icon: "chat" },
  { href: "/exit", key: "exit", icon: "car" },
  { href: "/calendar", key: "calendar", icon: "calendar" },
  { href: "/seats", key: "seats", icon: "seat" },
  { href: "/developers", key: "developers", icon: "code" },
  { href: "/local", key: "local", icon: "people" },
  { href: "/admin", key: "admin", icon: "shield" },
];
const F = (href: string) => FEATURES.find((f) => f.href === href)!;

/** 넓은 화면(lg, 1024px 이상) 상단 메뉴 */
export const TOP_NAV: NavItem[] = [HOME, F("/chat"), F("/exit"), F("/calendar"), F("/seats"), F("/lost"), MORE];
/** 좁은 화면 하단 탭(5개) */
export const BOTTOM_TABS: NavItem[] = [HOME, F("/chat"), F("/exit"), F("/calendar"), MORE];

const inNav = (nav: NavItem[], href: string) => nav.some((n) => n.href === href);

/** 더보기 타일: 기능 화면마다 상단 메뉴·하단 탭에 있는지 — 있으면 그 화면 크기에서 타일을 숨긴다 */
export const MORE_TILES: (NavItem & { inTop: boolean; inBottom: boolean })[] = FEATURES.map((f) => ({ ...f, inTop: inNav(TOP_NAV, f.href), inBottom: inNav(BOTTOM_TABS, f.href) })).filter((f) => !(f.inTop && f.inBottom));

/** 그 내비게이션에 없는 기능 화면의 경로 — 그 화면들에 있을 때 '더보기'를 활성으로 표시한다 */
export const pathsUnderMore = (nav: NavItem[]) => ["/more", ...FEATURES.filter((f) => !inNav(nav, f.href)).map((f) => f.href)];
