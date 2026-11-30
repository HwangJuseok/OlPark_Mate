import { Thumb } from "@/components/ui/Thumb";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { MyShowActions } from "@/components/myshow/MyShowActions";
import { StationRoutes } from "@/components/myshow/StationRoutes";
import { SeatExplorer } from "@/components/seats/SeatExplorer";
import { Card } from "@/components/ui/Card";
import { PageTitle } from "@/components/ui/PageTitle";
import { FixtureNotice, SourceBadge } from "@/components/ui/SourceBadge";
import { datasetInfo } from "@/lib/data/registry";
import { venueAccess } from "@/lib/data/venueAccess";
import type { SourceMeta } from "@/lib/data/types";
import { VENUE_MAP } from "@/lib/data/venues";
import { EVENT_VENUE_TO_SEATVIEW } from "@/lib/seatview";
import { listEvents } from "@/lib/tools/events";
import type { Lang } from "@/lib/tools/types";
import { addDays, todayKST } from "@/lib/time";
import { kopisAge, kopisBooking, kopisPrice, kopisSchedule } from "@/lib/i18n/kopisText";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { data } = await listEvents(
    "2010-01-01",
    addDays(todayKST(), 365),
    (await getLocale()) as Lang,
  );
  const ev = [...data.events, ...data.recent].find(
    (e) => e.id === decodeURIComponent(id),
  );
  return { title: ev?.title };
}

export default async function EventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const lang = (await getLocale()) as Lang;
  const t = await getTranslations("event");
  const tc = await getTranslations("common");
  // KOPIS 고정 패턴 값(요일·연령·가격)은 규칙으로 번역하고, 못 바꾼 부분은 원문 표시(D-076 Ev3)
  const shown = (r?: { text: string; done: boolean }) => (r ? (r.done ? r.text : `${r.text} (${tc("original")})`) : undefined);
  const { data, sources } = await listEvents(
    "2010-01-01",
    addDays(todayKST(), 365),
    lang,
  );
  const ev = [...data.events, ...data.recent].find(
    (e) => e.id === decodeURIComponent(id),
  );
  if (!ev) notFound();
  const v = ev.venue ? VENUE_MAP[ev.venue] : undefined;
  const seatVenue = ev.venue ? EVENT_VENUE_TO_SEATVIEW[ev.venue] : undefined;
  const ts = await getTranslations("seats");
  const tm = await getTranslations("myshow");
  const tAccess = await getTranslations("access");
  const info = datasetInfo("realistic");
  const realisticSource: SourceMeta = {
    key: info.key,
    dataset: info.nameKo,
    provider: info.provider,
    url: info.url,
    fetchedAt: "2025-03-24",
    mode: "file",
  };

  return (
    <>
      <PageTitle title={ev.title} />
      {/* 언제·어디를 제목 바로 아래 한 줄로(D-076 Ev5). 데이터에 없는 값은 비운다 */}
      <p className="-mt-3 mb-4 px-1 text-sm text-ink-700">
        {[`${ev.startDate}${ev.endDate && ev.endDate !== ev.startDate ? ` ~ ${ev.endDate}` : ""}`, v ? (lang === "ko" ? v.nameKo : v.nameEn) : undefined, ev.runtimeMin ? t("minutes", { n: ev.runtimeMin }) : undefined].filter(Boolean).join(" · ")}
      </p>
      <div className="space-y-3">
        <Card title={tm("title")} icon="calendar">
          <MyShowActions
            today={todayKST()}
            show={{
              id: ev.id,
              title: ev.title,
              venue: ev.venue,
              venueName: v ? (lang === "ko" ? v.nameKo : v.nameEn) : undefined,
              startDate: ev.startDate,
              endDate: ev.endDate,
              schedule: ev.schedule,
              runtimeMin: ev.runtimeMin,
            }}
          />
        </Card>
        {ev.venue && venueAccess(ev.venue) && (
          <Card title={tAccess("title")} icon="train">
            <StationRoutes venue={ev.venue} compact />
          </Card>
        )}
        <Card>
          <div className="flex gap-3">
            {ev.imageUrl && (
              <Thumb
                src={ev.imageUrl}
                width={112}
                height={144}
                className="h-36 w-28 shrink-0 rounded-lg bg-ink-100 object-cover"
              />
            )}
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="muted">{t("date")}</dt>
              <dd>
                {ev.startDate}
                {ev.endDate && ev.endDate !== ev.startDate
                  ? ` ~ ${ev.endDate}`
                  : ""}
              </dd>
              {(ev.schedule || ev.startTime) && (
                <>
                  <dt className="muted">{t("time")}</dt>
                  <dd>{shown(kopisSchedule(ev.schedule, lang)) ?? ev.startTime}</dd>
                </>
              )}
              {ev.cast && (
                <>
                  <dt className="muted">{t("cast")}</dt>
                  <dd>{ev.cast}</dd>
                </>
              )}
              {ev.age && (
                <>
                  <dt className="muted">{t("age")}</dt>
                  <dd>{shown(kopisAge(ev.age, lang))}</dd>
                </>
              )}
              {ev.price && (
                <>
                  <dt className="muted">{t("price")}</dt>
                  <dd>{shown(kopisPrice(ev.price, lang))}</dd>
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
          {(ev.booking?.length || ev.url) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {ev.booking?.map((b) => (
                <a
                  key={b.url}
                  href={b.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary rounded-xl px-3 py-2 text-sm"
                >
                  {t("bookAt", { name: kopisBooking(b.name, lang) })}
                </a>
              ))}
              {ev.url && (
                <a
                  href={ev.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl bg-ink-50 px-3 py-2 text-sm font-semibold text-ink-800"
                >
                  {t("officialPage")} ›
                </a>
              )}
            </div>
          )}
          {(ev.schedule || ev.price || ev.booking) && (
            <p className="muted mt-2 text-2xs">{t("kopisNote")}</p>
          )}
          <SourceBadge sources={sources} />
          <FixtureNotice sources={sources} />
        </Card>

        <Card title={t("preview3d")} icon="grid">
          {seatVenue ? (
            <>
              <SeatExplorer initialVenue={seatVenue} venues={[seatVenue]} />
              <Link
                href={`/seats?venue=${seatVenue}`}
                className="mt-3 inline-block text-sm font-semibold text-brand-600"
              >
                {ts("more")} ›
              </Link>
              <SourceBadge sources={[realisticSource]} />
            </>
          ) : (
            <p className="muted text-sm">{t("noModel")}</p>
          )}
        </Card>

        <Link
          href={`/exit?venue=${ev.venue ?? "kspodome"}&date=${ev.startDate}`}
          className="card block p-4 text-center font-semibold text-ink-800"
        >
          {t("exitForecast")} ›
        </Link>
      </div>
    </>
  );
}
