import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { PrefsControls } from "./PrefsControls";

export async function AppHeader() {
  const t = await getTranslations("common");
  const c = await cookies();
  return (
    <header className="sticky top-0 z-30 bg-navy-900 text-white shadow">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2.5">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full bg-orange-500 text-sm font-black">
            OP
          </span>
          <span className="leading-tight">
            {t("appName")}
            <span className="block text-[11px] font-normal text-navy-100/80">{t("tagline")}</span>
          </span>
        </Link>
        <PrefsControls initialLg={c.get("olpark_lg")?.value === "1"} initialHc={c.get("olpark_hc")?.value === "1"} />
      </div>
    </header>
  );
}
