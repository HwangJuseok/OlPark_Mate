import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { ContrastSwitch } from "@/components/layout/PrefsControls";
import { Icon, type IconName } from "@/components/ui/Icon";
import { PageTitle } from "@/components/ui/PageTitle";
import { navMeta } from "@/lib/meta";

export const generateMetadata = navMeta("more");

export default async function MorePage() {
  const t = await getTranslations("nav");
  const tm = await getTranslations("more");
  const c = await cookies();
  // 모바일에서 유실물은 하단 탭에 없으므로 더보기 첫 자리에 둔다(D-076 M1). 하단 탭 구성은 그대로
  const items: { href: string; key: string; icon: IconName }[] = [
    { href: "/lost", key: "lost", icon: "bag" },
    { href: "/developers", key: "developers", icon: "code" },
    { href: "/local", key: "local", icon: "people" },
    { href: "/calendar", key: "calendar", icon: "calendar" },
    { href: "/seats", key: "seats", icon: "seat" },
    { href: "/admin", key: "admin", icon: "shield" },
  ];
  return (
    <>
      <PageTitle title={tm("title")} />
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {items.map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              className="card tap flex h-full flex-col items-center gap-2 p-5 text-center font-semibold"
            >
              <Icon name={i.icon} className="h-8 w-8 text-brand-500" />
              {t(i.key)}
            </Link>
          </li>
        ))}
      </ul>
      <section className="card mt-4 p-5" aria-labelledby="settings">
        <h2 id="settings" className="mb-3 text-base font-bold text-ink-900">
          {tm("settings")}
        </h2>
        <ContrastSwitch initial={c.get("olpark_contrast")?.value === "1"} />
      </section>
    </>
  );
}
