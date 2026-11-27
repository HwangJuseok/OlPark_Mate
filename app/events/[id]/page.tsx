import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { VenueModel } from "@/components/events/VenueModel";
import { Card } from "@/components/ui/Card";
import { PageTitle } from "@/components/ui/PageTitle";
import { FixtureNotice, SourceBadge } from "@/components/ui/SourceBadge";
import { datasetInfo } from "@/lib/data/registry";
import type { SourceMeta } from "@/lib/data/types";
import { VENUE_MAP } from "@/lib/data/venues";
import { listEvents } from "@/lib/tools/events";
import type { Lang } from "@/lib/tools/types";
import { addDays, todayKST } from "@/lib/time";

export const dynamic = "force-dynamic";

/** 실감형 3D 모델이 있는 공연장 (현재 KSPO DOME = 올림픽 체조경기장) */
const MODELS: Record<string, { src: string; sizeMB: number }> = { kspodome: { src: "/models/kspodome.glb", sizeMB: 7.9 } };

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lang = (await getLocale()) as Lang;
  const t = await getTranslations("event");
  const { data, sources } = await listEvents("2010-01-01", addDays(todayKST(), 365), lang);
  const ev = [...data.events, ...data.recent].find((e) => e.id === decodeURIComponent(id));
  if (!ev) notFound();
  const v = ev.venue ? VENUE_MAP[ev.venue] : undefined;
  const model = ev.venue ? MODELS[ev.venue] : undefined;
  const info = datasetInfo("realistic");
  const realisticSource: SourceMeta = { key: info.key, dataset: info.nameKo, provider: info.provider, url: info.url, fetchedAt: "2025-03-24", mode: "file" };

  return (
    <>
      <PageTitle title={ev.title} />
      <div className="space-y-3">
        <Card>
          <div className="flex gap-3">
            {ev.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={ev.imageUrl} alt="" className="h-36 w-28 shrink-0 rounded-lg bg-navy-100 object-cover" />
            )}
            <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="muted">{t("date")}</dt>
              <dd>
                {ev.startDate}
                {ev.endDate && ev.endDate !== ev.startDate ? ` ~ ${ev.endDate}` : ""}
              </dd>
              {ev.startTime && (
                <>
                  <dt className="muted">{t("time")}</dt>
                  <dd>{ev.startTime}</dd>
                </>
              )}
              {ev.runtimeMin && (
                <>
                  <dt className="muted">{t("runtime")}</dt>
                  <dd>{t("minutes", { n: ev.runtimeMin })}</dd>
                </>
              )}
              <dt className="muted">{t("venue")}</dt>
              <dd>
                {v ? (lang === "ko" ? v.nameKo : v.nameEn) : t("unknownVenue")}
                {ev.venueInferred ? ` (${t("inferred")})` : ""}
              </dd>
            </dl>
          </div>
          {ev.url && (
            <a href={ev.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-orange-600 underline">
              {t("tickets")} ↗
            </a>
          )}
          <SourceBadge sources={sources} />
          <FixtureNotice sources={sources} />
        </Card>

        <Card title={t("preview3d")} icon="grid">
          {model ? (
            <>
              <VenueModel src={model.src} sizeMB={model.sizeMB} title={`${v?.nameKo ?? ""} 3D`} />
              <p className="muted mt-2 text-xs">{t("modelNote")}</p>
              <SourceBadge sources={[realisticSource]} />
            </>
          ) : (
            <p className="muted text-sm">{t("noModel")}</p>
          )}
        </Card>

        <Link href={`/exit?venue=${ev.venue ?? "kspodome"}&date=${ev.startDate}`} className="card block p-4 text-center font-semibold text-navy-800">
          → {t("exitForecast")}
        </Link>
      </div>
    </>
  );
}
