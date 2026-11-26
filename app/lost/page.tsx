import { getLocale, getTranslations } from "next-intl/server";
import { LostList } from "@/components/cards/Cards";
import { Card } from "@/components/ui/Card";
import { PageTitle } from "@/components/ui/PageTitle";
import { FixtureNotice, SourceBadge } from "@/components/ui/SourceBadge";
import type { LostItem } from "@/lib/data/types";
import { searchLostItems } from "@/lib/tools/lost";
import type { Lang } from "@/lib/tools/types";

export const dynamic = "force-dynamic";

export default async function LostPage({ searchParams }: { searchParams: Promise<{ q?: string; from?: string }> }) {
  const t = await getTranslations("lost");
  const lang = (await getLocale()) as Lang;
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 60);
  const r = await searchLostItems.run({ query: q, date_from: sp.from || undefined, lang });
  const d = r.data as { keywords: string[]; items: LostItem[]; total: number };
  return (
    <>
      <PageTitle title={t("title")} intro={t("intro")} />
      <Card>
        <form className="flex flex-wrap gap-2" role="search">
          <label htmlFor="q" className="sr-only">{t("placeholder")}</label>
          <input id="q" name="q" defaultValue={q} placeholder={t("placeholder")} className="min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 py-2" />
          <label htmlFor="from" className="sr-only">{t("from")}</label>
          <input id="from" name="from" type="date" defaultValue={sp.from} className="rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-2 text-sm" title={t("from")} />
          <button className="rounded-lg bg-orange-500 px-4 font-semibold text-white">🔍</button>
        </form>
        {q && d.keywords.length > 0 && <p className="muted mt-2 text-xs">{t("translated", { q: d.keywords.join(", ") })}</p>}
      </Card>
      <Card className="mt-3" title={t("results", { n: d.items.length })} icon="bag">
        <LostList items={d.items} />
        <p className="muted mt-2 text-xs">{t("privacy")} · {t("contact")}</p>
        <SourceBadge sources={r.sources} />
        <FixtureNotice sources={r.sources} />
      </Card>
    </>
  );
}
