import { Thumb } from "@/components/ui/Thumb";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import {
  CrowdGauge,
  EventList,
  ParkingView,
  WeatherView,
} from "@/components/cards/Cards";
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
import { MyShowCard } from "@/components/myshow/MyShowCard";
import { GoToShow } from "@/components/home/GoToShow";
import { withoutOldPosts } from "@/lib/data/freshness";
import { addDays, todayKST } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function Home() {
  const lang = (await getLocale()) as Lang;
  const t = await getTranslations();
  const today = todayKST();
  const [todayEv, upcoming, parking, weather, crowd, notices, city, hot] =
    await Promise.all([
      getEvents.run({ date_from: today, date_to: today, lang }),
      getEvents.run({
        date_from: addDays(today, 1),
        date_to: addDays(today, 45),
        lang,
      }),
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
  // 공원 안 전시·행사(서울시 도시데이터) — 오늘 진행 중인 것만, 같은 제목 중복 제거
  const parkEvents = [
    ...new Map(
      (city?.data.events ?? [])
        .filter((e) => e.from <= today && e.to >= today)
        .map((e) => [e.name, e]),
    ).values(),
  ].slice(0, 4);
  const briefing = composeBriefing(lang, {
    weather: weather?.data,
    today,
    events: ev,
    crowd: cd,
    parking: pk,
  });

  const quick: { href: string; key: string; icon: IconName }[] = [
    { href: "/chat", key: "chat", icon: "chat" },
    { href: "/exit", key: "exit", icon: "car" },
    { href: "/lost", key: "lost", icon: "bag" },
    { href: "/seats", key: "seats", icon: "seat" },
  ];

  // 오늘 공연 외에 다가오는 공연도 함께(이미 오늘 목록에 있는 공연은 제외)
  const todayIds = new Set(ev.events.map((e) => e.id));
  const nextUp = {
    ...up,
    events: up.events.filter((e) => !todayIds.has(e.id)),
  };

  /*
   * 배치: 좁은 화면 1열 → sm 2열 → lg 3열(웹사이트형).
   * lg: 왼쪽 열 [요약 · 공연·행사 · 공지 · 바로가기], 오른쪽 열 [날씨 · 주차 · 붐빔] 가 서로 높이를 맞추지 않고 따로 쌓인다
   */
  return (
    <>
      {/* 첫 화면 행동 문구: 공연을 고르면 '내 공연' 여정. 저장한 공연이 있으면 여정 카드가 대신 보인다(브라우저 저장) */}
      <GoToShow
        today={today}
        shows={[...ev.events, ...nextUp.events].map((e) => ({ id: e.id, title: e.title, venue: e.venue, venueName: e.venueName, startDate: e.startDate, endDate: e.endDate, schedule: e.schedule, runtimeMin: e.runtimeMin }))}
      />
      <MyShowCard today={today} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:items-start lg:gap-4">
        {/* 넓은 화면: 왼쪽(2칸)과 오른쪽 열이 따로 쌓인다 — 주차 카드가 길어져도 왼쪽 카드에 빈칸이 생기지 않게.
            좁은 화면: 두 묶음이 contents 로 풀려 order 순서(요약→공연→주차→날씨→붐빔→바로가기→공지)로 한 줄씩 */}
        <div className="contents lg:col-span-2 lg:flex lg:flex-col lg:gap-4">
          <section className="card order-1 flex flex-col justify-between bg-brand-50 p-5 sm:col-span-2 lg:order-none lg:p-6">
            <div>
              <p className="text-xs font-semibold text-brand-700">
                {t("home.briefing")} · {today}
              </p>
              <p className="mt-1.5 text-xl leading-snug font-bold tracking-tight text-ink-900 lg:text-2xl">
                {briefing.head}
              </p>
              {briefing.lines.length > 0 && (
                <ul className="mt-2.5 space-y-1.5">
                  {briefing.lines.map((l) => (
                    <li
                      key={l.text}
                      className="flex items-start gap-2 text-sm leading-snug text-ink-800 lg:text-base"
                    >
                      <Icon
                        name={l.icon}
                        className="mt-0.5 h-[18px] w-[18px] shrink-0 text-brand-700"
                      />
                      <span>{l.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Link
              href="/chat"
              className="mt-4 inline-flex items-center gap-1.5 self-start text-sm font-semibold text-brand-700 underline-offset-2 hover:underline"
            >
              <Icon name="chat" className="h-5 w-5" /> {t("home.askAi")} →
            </Link>
          </section>
          <Card
            title={t("home.todayEvents")}
            icon="music"
            className="order-2 sm:col-span-2 lg:order-none"
          >
            <EventList
              data={ev.events.length ? ev : { ...ev, events: [], recent: [] }}
              showRecent={false}
            />
            {nextUp.events.length > 0 && (
              <>
                <p className="mt-4 mb-1.5 text-xs font-semibold text-ink-700">
                  {t("home.upcoming")}
                </p>
                <EventList
                  data={nextUp}
                  limit={ev.events.length ? 3 : 4}
                  hideEmptyNote
                />
              </>
            )}
            {!ev.events.length && !nextUp.events.length && (
              <EventList data={{ ...up, events: [] }} limit={3} hideEmptyNote />
            )}
            {parkEvents.length > 0 && (
              <div className="mt-4">
                <p className="mb-1.5 text-xs font-semibold text-ink-700">
                  {t("home.parkExhibits")}
                </p>
                <ul className="grid gap-2 lg:grid-cols-2 lg:gap-3">
                  {parkEvents.map((e) => (
                    <li key={e.name} className="flex gap-3">
                      {e.thumb ? (
                        <Thumb
                          src={e.thumb}
                          width={48}
                          height={48}
                          className="h-12 w-12 shrink-0 rounded-lg bg-ink-100 object-cover"
                        />
                      ) : null}
                      <div className="min-w-0">
                        <a
                          href={e.url}
                          target="_blank"
                          rel="noreferrer"
                          className="line-clamp-2 text-sm font-semibold leading-snug text-ink-900 underline-offset-2 hover:underline"
                        >
                          {e.name}
                        </a>
                        <p className="muted text-xs">
                          {e.from} ~ {e.to} · {e.place}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <SourceBadge sources={todayEv.sources} />
            <FixtureNotice sources={todayEv.sources} />
          </Card>
          <Card
            title={t("home.notices")}
            icon="info"
            className="order-7 sm:col-span-2 lg:order-none"
          >
            <PostList
              items={withoutOldPosts(
                [...hot.items.slice(0, 2), ...notices.items],
                today,
              ).slice(0, 5)}
              limit={5}
            />
            <SourceBadge sources={[hot.source, notices.source]} />
          </Card>
          <Card title={t("home.quick")} className="order-6 lg:order-none">
            <div className="grid grid-cols-4 gap-2">
              {quick.map((q) => (
                <Link
                  key={q.href}
                  href={q.href}
                  className="tap flex flex-col items-center gap-1.5 rounded-xl bg-ink-50 px-1 py-3 text-center text-xs font-semibold text-ink-800 hover:bg-ink-100"
                >
                  <Icon name={q.icon} className="h-6 w-6 text-brand-500" />
                  {t(`nav.${q.key}`)}
                </Link>
              ))}
            </div>
          </Card>
        </div>
        <div className="contents lg:flex lg:flex-col lg:gap-4">
          <Card
            title={t("home.weather")}
            icon="sun"
            className="order-4 lg:order-none"
          >
            <WeatherView
              now={weather?.data.now}
              day={wday}
              hours={weather?.data.hours.filter((h) =>
                h.time.startsWith(today),
              )}
              days={weather?.data.days
                .filter((d) => d.date > today)
                .slice(0, 3)}
            />
            {weather && <SourceBadge sources={[weather.source]} />}
          </Card>
          <Card
            id="parking"
            title={t("home.parking")}
            icon="parking"
            className="order-3 lg:order-none"
          >
            <ParkingView data={pk} />
            <SourceBadge sources={parking.sources} />
          </Card>
          <Card
            title={t("home.crowd")}
            icon="people"
            className="order-5 lg:order-none"
          >
            <CrowdGauge day={cd} />
            {city && (
              <div className="mt-3 rounded-xl bg-ink-50 p-3">
                <p className="muted text-xs">{t("home.crowdLiveTitle")}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm font-semibold text-ink-900">
                  <span
                    className={`pill ${/붐빔/.test(city.data.level) ? "pill-bad" : /보통/.test(city.data.level) ? "pill-warn" : "pill-ok"}`}
                  >
                    {city.data.level}
                  </span>
                  {t("home.crowdLive", {
                    min: city.data.min.toLocaleString(),
                    max: city.data.max.toLocaleString(),
                  })}
                </p>
                <p className="muted mt-0.5 text-2xs">
                  {t("common.observedAt", { time: city.data.time.slice(11) })}
                </p>
              </div>
            )}
            <SourceBadge
              sources={[...crowd.sources, ...(city ? [city.source] : [])]}
            />
          </Card>
        </div>
      </div>
    </>
  );
}
