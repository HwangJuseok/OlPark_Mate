import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Icon, type IconName } from "@/components/ui/Icon";
import { PageTitle } from "@/components/ui/PageTitle";

export default async function MorePage() {
  const t = await getTranslations("nav");
  const tm = await getTranslations("more");
  const items: { href: string; key: string; icon: IconName }[] = [
    { href: "/lost", key: "lost", icon: "bag" },
    { href: "/local", key: "local", icon: "people" },
    { href: "/calendar", key: "calendar", icon: "calendar" },
    { href: "/developers", key: "developers", icon: "code" },
    { href: "/admin", key: "admin", icon: "shield" },
  ];
  return (
    <>
      <PageTitle title={tm("title")} />
      <ul className="grid grid-cols-2 gap-3">
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="card flex flex-col items-center gap-2 p-5 text-center font-semibold">
              <Icon name={i.icon} className="h-8 w-8 text-orange-500" />
              {t(i.key)}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
