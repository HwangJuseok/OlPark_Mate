"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import type { BoardPost, CourseItem, NearbyFacility } from "@/lib/data/types";
import type { LocalData } from "@/lib/tools/local";

/**
 * 생활체육 화면 본문(페이지와 챗봇 카드가 같이 씀).
 * 공지는 제목만 한 줄씩 보여 주고 누르면 내용이 펼쳐진다. 목록은 처음 `limit`개만 보여 주고 '더 보기'로 나머지를 연다.
 */
export function LocalView({
  data,
  limit = 6,
}: {
  data: LocalData;
  limit?: number;
}) {
  const t = useTranslations("local");
  const nearbyIn = data.nearby?.publicList.filter((f) => f.inPark) ?? [];
  const nearbyOut = data.nearby?.publicList.filter((f) => !f.inPark) ?? [];
  return (
    <div className="space-y-5">
      {data.winter !== undefined && (
        <p className="flex flex-wrap items-center gap-2 text-xs">
          {data.winter && (
            <span className="rounded-full bg-brand-100 px-3 py-1 font-semibold text-brand-700">
              ❄ {t("winter")}
            </span>
          )}
          <span className="muted">{t("winterNote")}</span>
        </p>
      )}
      {data.archived?.map((a) => (
        <p key={a.name} className="muted text-xs leading-relaxed">
          {t("archived", {
            name: t(`archivedName.${a.name}`),
            year: a.year,
          })}
        </p>
      ))}

      {data.tennis && data.tennis.length > 0 && (
        <Section title={t("tennisFree")}>
          <TennisTable rows={data.tennis} />
          <p className="muted mt-1 text-[11px]">{t("freeTotal")}</p>
        </Section>
      )}
      {data.nearbyTennis && data.nearbyTennis.length > 0 && (
        <Section title={t("nearbyTennis")} count={data.nearbyTennis.length}>
          <FacilityList items={data.nearbyTennis} limit={limit} />
        </Section>
      )}

      {data.nearby && (
        <>
          <p className="muted text-xs leading-relaxed">{t("nearbyIntro")}</p>
          <Section title={t("nearbyInParkTitle")} count={nearbyIn.length}>
            <FacilityList items={nearbyIn} limit={limit} />
          </Section>
          <Section title={t("nearbyPublicTitle")} count={nearbyOut.length}>
            <FacilityList items={nearbyOut} limit={limit} />
          </Section>
          <Section
            title={t("nearbyPrivateTitle")}
            count={data.nearby.privateTotal}
          >
            <p className="flex flex-wrap gap-1.5">
              {data.nearby.privateByType.map(([type, n]) => (
                <span key={type} className="chip text-xs">
                  {type} <b className="ml-0.5">{n}</b>
                </span>
              ))}
            </p>
          </Section>
        </>
      )}

      {data.notices.length > 0 && (
        <Section title={t("notices")} count={data.notices.length}>
          <NoticeList items={data.notices} limit={limit} />
        </Section>
      )}

      {data.courses.length > 0 && (
        <Section title={t("courses")} count={data.courses.length}>
          {data.courseSports && data.courseSports.length > 0 && (
            <p className="-mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
              {data.courseSports.map((s) => (
                <Link
                  key={s}
                  href={`/local?tab=${data.type}&q=${encodeURIComponent(s)}`}
                  className="chip shrink-0 text-xs"
                >
                  {s}
                </Link>
              ))}
            </p>
          )}
          <CourseList items={data.courses} limit={limit} />
        </Section>
      )}

      {data.events.length > 0 && (
        <Section title={t("events")} count={data.events.length}>
          <ul className="divide-y divide-[var(--line)]">
            {data.events.map((e) => (
              <li
                key={e.id}
                className="flex items-baseline justify-between gap-3 py-2 text-sm"
              >
                <span className="min-w-0 truncate">{e.title}</span>
                <span className="muted shrink-0 text-xs tabular-nums">
                  {shortDate(e.start ?? e.date)}
                  {e.end && e.end !== e.start ? ` ~ ${shortDate(e.end)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {data.sportsItems && data.sportsItems.length > 0 && (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] font-bold text-ink-900 [&::-webkit-details-marker]:hidden">
            {t("sportsItems", { n: data.sportsItems.length })}
            <Chevron />
          </summary>
          <p className="mt-2 flex flex-wrap gap-1">
            {data.sportsItems.slice(0, 120).map((n) => (
              <span key={n} className="chip text-[11px]">
                {n}
              </span>
            ))}
          </p>
        </details>
      )}

      {data.books && (
        <Section title={t("books")} count={data.books.length}>
          <MoreList
            total={data.books.length}
            limit={limit * 2}
            render={(n) => (
              <ul className="divide-y divide-[var(--line)]">
                {data.books!.slice(0, n).map((b) => (
                  <li key={b.id} className="py-2 text-sm">
                    {b.url ? (
                      <a
                        href={b.url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium underline-offset-2 hover:underline"
                      >
                        {b.title}
                      </a>
                    ) : (
                      <span className="font-medium">{b.title}</span>
                    )}
                    {b.author && (
                      <span className="muted block text-xs">{b.author}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          />
        </Section>
      )}
    </div>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section>
      <h3 className="mb-1 flex items-baseline gap-1.5 text-[13px] font-bold text-ink-900">
        {title}
        {count !== undefined && (
          <span className="muted text-xs font-normal">{count}</span>
        )}
      </h3>
      {children}
    </section>
  );
}

/** 처음 limit 개만, 버튼으로 전부 */
function MoreList({
  total,
  limit,
  render,
}: {
  total: number;
  limit: number;
  render: (n: number) => ReactNode;
}) {
  const t = useTranslations("local");
  const [open, setOpen] = useState(false);
  const n = open ? total : Math.min(limit, total);
  return (
    <>
      {render(n)}
      {total > limit && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="mt-1 w-full rounded-lg py-2 text-center text-[13px] font-semibold text-brand-700 hover:bg-brand-50"
        >
          {open ? t("showLess") : t("showMore", { n: total - limit })}
        </button>
      )}
    </>
  );
}

/**
 * 공지: 제목 한 줄 → 누르면 내용·원문 링크가 펼쳐진다.
 *  - 출처가 하나뿐이면 이름표(스케이트장 등)를 모든 줄에 반복하지 않는다
 *  - 날짜가 전부 같으면 글 작성일이 아니라 일괄 적재일이라(스케이트장 11건 모두 같은 날) 날짜를 숨긴다
 *  - 내용도 원문 링크도 없으면 펼칠 게 없으니 그냥 제목만
 */
function NoticeList({ items, limit }: { items: BoardPost[]; limit: number }) {
  const t = useTranslations("local");
  const showCat = new Set(items.map((p) => p.category)).size > 1;
  const showDate = new Set(items.map((p) => p.date)).size > 1;
  return (
    <MoreList
      total={items.length}
      limit={limit}
      render={(n) => (
        <ul className="divide-y divide-[var(--line)]">
          {items.slice(0, n).map((p) => {
            const head = (
              <>
                {showCat && p.category && (
                  <span className="shrink-0 rounded bg-ink-50 px-1.5 py-0.5 text-[11px] font-semibold text-ink-700">
                    {p.category}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate group-open:whitespace-normal">
                  {p.title}
                </span>
                {showDate && p.date && (
                  <span className="muted shrink-0 text-xs tabular-nums">
                    {shortDate(p.date)}
                  </span>
                )}
              </>
            );
            if (!p.summary && !p.url)
              return (
                <li
                  key={`${p.category ?? ""}-${p.id}`}
                  className="flex items-center gap-2 py-2.5 text-sm"
                >
                  {head}
                </li>
              );
            return (
              <li key={`${p.category ?? ""}-${p.id}`}>
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-center gap-2 py-2.5 text-sm [&::-webkit-details-marker]:hidden">
                    {head}
                    <Chevron />
                  </summary>
                  <div className="mb-3 rounded-lg bg-ink-50 px-3 py-2.5 text-[13px] leading-relaxed text-ink-800">
                    {p.summary && (
                      <p className="whitespace-pre-line">{p.summary}</p>
                    )}
                    {p.url && (
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className={`${p.summary ? "mt-1.5 " : ""}inline-block font-semibold text-brand-700 underline-offset-2 hover:underline`}
                      >
                        {t("openOriginal")} ↗
                      </a>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    />
  );
}

function CourseList({ items, limit }: { items: CourseItem[]; limit: number }) {
  const t = useTranslations("local");
  return (
    <MoreList
      total={items.length}
      limit={limit}
      render={(n) => (
        <ul className="divide-y divide-[var(--line)]">
          {items.slice(0, n).map((c) => (
            <li key={`${c.center}-${c.id}`} className="py-2 text-sm">
              <span className="font-medium">{c.name}</span>
              <span className="muted block text-xs">
                {[
                  c.center,
                  c.sport,
                  c.days,
                  c.time,
                  c.capacity ? t("capacity", { n: c.capacity }) : undefined,
                  c.fee ? t("fee", { n: c.fee.toLocaleString() }) : undefined,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      )}
    />
  );
}

function TennisTable({ rows }: { rows: NonNullable<LocalData["tennis"]> }) {
  const t = useTranslations("local");
  const courts = [...new Set(rows.map((d) => d.court))];
  return (
    <div
      className="overflow-x-auto"
      tabIndex={0}
      role="region"
      aria-label={t("tennisFree")}
    >
      <table className="w-full text-center text-xs">
        <thead className="muted">
          <tr>
            <th className="py-1 text-left">{t("dateCol")}</th>
            {courts.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...new Set(rows.map((d) => d.date))].slice(0, 7).map((date) => (
            <tr key={date} className="border-t border-[var(--line)]">
              <td className="py-1 text-left">{date.slice(5)}</td>
              {rows
                .filter((d) => d.date === date)
                .map((d) => (
                  <td
                    key={d.court}
                    className={
                      d.free === 0
                        ? "text-bad"
                        : d.free >= 3
                          ? "font-bold text-ok"
                          : ""
                    }
                  >
                    {d.free}/{d.total}
                  </td>
                ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 체육시설 목록: 이름·거리·종류·실내외·전화 + 지도 링크(카카오맵, 좌표 그대로) */
function FacilityList({
  items,
  limit,
}: {
  items: NearbyFacility[];
  limit: number;
}) {
  const t = useTranslations("local");
  return (
    <MoreList
      total={items.length}
      limit={limit}
      render={(n) => (
        <ul className="divide-y divide-[var(--line)]">
          {items.slice(0, n).map((f) => (
            <li
              key={f.id}
              className="flex items-center justify-between gap-3 py-2 text-sm"
            >
              <span className="min-w-0">
                <span className="font-medium">{f.name}</span>
                <span className="muted block text-xs">
                  {[
                    t("km", { n: f.distanceKm }),
                    f.type,
                    f.inout && f.inout !== "없음" ? f.inout : undefined,
                    f.tel,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <a
                href={`https://map.kakao.com/link/map/${encodeURIComponent(f.name)},${f.lat},${f.lon}`}
                target="_blank"
                rel="noopener noreferrer"
                className="chip shrink-0 text-[11px]"
              >
                {t("map")} ↗
              </a>
            </li>
          ))}
        </ul>
      )}
    />
  );
}

function Chevron() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-4 w-4 shrink-0 text-ink-600 transition-transform group-open:rotate-180"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/** 2026-11-23 → 26.11.23 */
function shortDate(d?: string) {
  return d ? d.slice(2, 10).replaceAll("-", ".") : "";
}
