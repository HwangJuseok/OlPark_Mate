import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CrowdGauge, EventList, ParkingView, WeatherView } from "@/components/cards/Cards";
import { Card } from "@/components/ui/Card";
import { Icon, type IconName } from "@/components/ui/Icon";
import { FixtureNotice, SourceBadge } from "@/components/ui/SourceBadge";
import { composeBriefing } from "@/lib/briefing";
import { loadWeather } from "@/lib/data/weather";
import { crowdForDates } from "@/lib/tools/crowd";
import { adapters } from "@/lib/data";
import { loadCityCrowd } from "@/lib/data/seoul";
import { PostList } from "@/components/cards/MoreViews";
import { getEvents, type EventsData } from "@/lib/tools/events";
import { getParkingStatus, type ParkingData } from "@/lib/tools/parking";
import type { Lang } from "@/lib/tools/types";
import { addDays, todayKST } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function Home() {
  const lang = (await getLocale()) as Lang;
  const t = await getTranslations();
  const today = todayKST();
  const [todayEv, upcoming, parking, weather, crowd, notices, city, hot] = await Promise.all([
    getEvents.run({ date_from: today, date_to: today, lang }),
    getEvents.run({ date_from: addDays(today, 1), date_to: addDays(today, 45), lang }),
    getParkingStatus.run({ lang }),
    loadWeather(),
    crowdForDates([today]),
    adapters.notices.load(),
    loadCityCrowd(),
    adapters.hotNews.load(),
  ]);
  const ev = todayEv.data as EventsData;
  const up = upcoming.data as EventsData;
  const pk = parking.data as ParkingData;
  const cd = crowd.days[0];
  const wday = weather?.data.days.find((d) => d.date === today);
  const briefing = composeBriefing(lang, { weather: weather?.data, today, events: ev, crowd: cd, parking: pk });

  const quick: { href: string; key: string; icon: IconName }[] = [
    { href: "/chat", key: "chat", icon: "chat" },
    { href: "/exit", key: "exit", icon: "car" },
    { href: "/lost", key: "lost", icon: "bag" },
    { href: "/local", key: "local", icon: "people" },
  ];

  return (
    <div className="space-y-3">
      <section className="card bg-brand-50 p-5">
        <p className="text-xs font-semibold text-brand-700">
          {t("home.briefing")} · {today}
        </p>
        <p className="mt-1.5 text-[18px] leading-snug font-bold tracking-tight text-ink-900">{briefing}</p>
        <Link href="/chat" className="btn-primary mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-[15px]">
          <Icon name="chat" className="h-5 w-5" /> {t("home.askAi")}
        </Link>
      </section>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Card title={t("home.todayEvents")} icon="music" className="sm:col-span-2">
          <EventList data={ev.events.length ? ev : { ...ev, events: [], recent: [] }} showRecent={false} />
          {!ev.events.length && up.events.length > 0 && (
            <>
              <p className="mt-3 mb-1 text-xs font-semibold text-ink-700">{t("home.upcoming")}</p>
              <EventList data={up} limit={3} />
            </>
          )}
          {!ev.events.length && !up.events.length && <EventList data={{ ...up, events: [] }} limit={3} hideEmptyNote />}
          <SourceBadge sources={todayEv.sources} />
          <FixtureNotice sources={todayEv.sources} />
        </Card>

        <Card title={t("home.parking")} icon="parking">
          <ParkingView data={pk} />
          <SourceBadge sources={parking.sources} />
        </Card>

        <div className="min-w-0 space-y-3">
          <Card title={t("home.weather")} icon="sun">
            <WeatherView now={weather?.data.now} day={wday} hours={weather?.data.hours.filter((h) => h.time.startsWith(today))} />
            {weather && <SourceBadge sources={[weather.source]} />}
          </Card>
          <Card title={t("home.crowd")} icon="people">
            <CrowdGauge day={cd} />
            {city && (
              <div className="mt-3 rounded-xl bg-ink-50 p-3">
                <p className="muted text-xs">{t("home.crowdLiveTitle")}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm font-semibold text-ink-900">
                  <span className={`pill ${/붐빔/.test(city.data.level) ? "pill-bad" : /보통/.test(city.data.level) ? "pill-warn" : "pill-ok"}`}>{city.data.level}</span>
                  {t("home.crowdLive", { min: city.data.min.toLocaleString(), max: city.data.max.toLocaleString() })}
                </p>
                <p className="muted mt-0.5 text-[11px]">{t("common.observedAt", { time: city.data.time.slice(11) })}</p>
              </div>
            )}
            <SourceBadge sources={[...crowd.sources, ...(city ? [city.source] : [])]} />
          </Card>
        </div>
      </div>

      <Card title={t("home.notices")} icon="info">
        <PostList items={[...hot.items.slice(0, 2), ...notices.items].slice(0, 5)} limit={5} />
        <SourceBadge sources={[hot.source, notices.source]} />
      </Card>

      <Card title={t("home.quick")}>
        <div className="grid grid-cols-4 gap-2">
          {quick.map((q) => (
            <Link key={q.href} href={q.href} className="flex flex-col items-center gap-1.5 rounded-xl bg-ink-50 px-1 py-3 text-center text-[12px] font-semibold text-ink-800">
              <Icon name={q.icon} className="h-6 w-6 text-brand-500" />
              {t(`nav.${q.key}`)}
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
