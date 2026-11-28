"use client";

import { useTranslations } from "next-intl";
import type { NearbyFacility } from "@/lib/data/types";
import type { LocalData } from "@/lib/tools/local";
import { PostList } from "./MoreViews";

export function LocalView({
  data,
  limit = 12,
}: {
  data: LocalData;
  limit?: number;
}) {
  const t = useTranslations("local");
  return (
    <div className="space-y-3">
      {data.winter !== undefined && (
        <p
          className={`rounded-lg px-2 py-1 text-xs ${data.winter ? "bg-brand-100 text-brand-700 font-semibold" : "bg-ink-50"}`}
        >
          ❄ {t("winter")}
          {data.winter ? " ✓" : ""} · {t("winterNote")}
        </p>
      )}
      {data.tennis && data.tennis.length > 0 && (
        <div
          className="overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="table"
        >
          <table className="w-full text-center text-xs">
            <thead className="muted">
              <tr>
                <th className="py-1 text-left">{t("dateCol")}</th>
                {[...new Set(data.tennis.map((d) => d.court))].map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...new Set(data.tennis.map((d) => d.date))]
                .slice(0, 7)
                .map((date) => (
                  <tr key={date} className="border-t border-[var(--line)]">
                    <td className="py-1 text-left">{date.slice(5)}</td>
                    {data
                      .tennis!.filter((d) => d.date === date)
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
          <p className="muted text-[11px]">{t("freeTotal")}</p>
        </div>
      )}
      {data.nearbyTennis && data.nearbyTennis.length > 0 && (
        <div>
          <p className="text-xs font-semibold">{t("nearbyTennis")}</p>
          <FacilityList items={data.nearbyTennis} />
        </div>
      )}
      {data.nearby && (
        <div className="space-y-3">
          <p className="muted text-xs leading-relaxed">{t("nearbyIntro")}</p>
          <div>
            <p className="text-xs font-semibold">
              {t("nearbyInPark", {
                n: data.nearby.publicList.filter((f) => f.inPark).length,
              })}
            </p>
            <FacilityList
              items={data.nearby.publicList.filter((f) => f.inPark)}
            />
          </div>
          <div>
            <p className="text-xs font-semibold">
              {t("nearbyPublic", {
                n: data.nearby.publicList.filter((f) => !f.inPark).length,
              })}
            </p>
            <FacilityList
              items={data.nearby.publicList.filter((f) => !f.inPark)}
            />
          </div>
          <div>
            <p className="text-xs font-semibold">
              {t("nearbyPrivate", { n: data.nearby.privateTotal })}
            </p>
            <p className="mt-1 flex flex-wrap gap-1">
              {data.nearby.privateByType.map(([type, n]) => (
                <span key={type} className="chip text-[11px]">
                  {type} {n}
                </span>
              ))}
            </p>
          </div>
        </div>
      )}
      {data.archived?.map((a) => (
        <p key={a.name} className="muted text-xs leading-relaxed">
          {t("archived", { name: t(`archivedName.${a.name}`), year: a.year })}
        </p>
      ))}
      {data.notices.length > 0 && (
        <div>
          <p className="text-xs font-semibold">{t("notices")}</p>
          <PostList items={data.notices} limit={5} />
        </div>
      )}
      {data.courses.length > 0 && (
        <div>
          <p className="text-xs font-semibold">{t("courses")}</p>
          <ul className="divide-y divide-[var(--line)]">
            {data.courses.slice(0, limit).map((c) => (
              <li key={`${c.center}-${c.id}`} className="py-1.5 text-sm">
                <span className="font-medium">{c.name}</span>
                <span className="muted block text-xs">
                  {c.center} · {c.sport}
                  {c.days ? ` · ${c.days}` : ""}
                  {c.time ? ` · ${c.time}` : ""}
                  {c.capacity ? ` · ${t("capacity", { n: c.capacity })}` : ""}
                  {c.fee ? ` · ${t("fee", { n: c.fee.toLocaleString() })}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data.sportsItems && data.sportsItems.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs font-semibold">
            {t("sportsItems", { n: data.sportsItems.length })}
          </summary>
          <p className="mt-1 flex flex-wrap gap-1">
            {data.sportsItems.slice(0, 120).map((n) => (
              <span key={n} className="chip text-[11px]">
                {n}
              </span>
            ))}
          </p>
        </details>
      )}
      {data.events.length > 0 && (
        <div>
          <p className="text-xs font-semibold">{t("events")}</p>
          <ul className="text-sm">
            {data.events.map((e) => (
              <li key={e.id} className="truncate">
                • {e.title}{" "}
                <span className="muted text-xs">{e.start ?? e.date}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data.books && (
        <ul className="divide-y divide-[var(--line)]">
          {data.books.map((b) => (
            <li key={b.id} className="py-1.5 text-sm">
              {b.url ? (
                <a
                  href={b.url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  {b.title}
                </a>
              ) : (
                b.title
              )}
              {b.author && (
                <span className="muted ml-1 text-xs">{b.author}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** 체육시설 목록: 이름·거리·종류·실내외·전화 + 지도 링크(카카오맵, 좌표 그대로) */
function FacilityList({ items }: { items: NearbyFacility[] }) {
  const t = useTranslations("local");
  return (
    <ul className="divide-y divide-[var(--line)]">
      {items.map((f) => (
        <li
          key={f.id}
          className="flex items-start justify-between gap-3 py-1.5 text-sm"
        >
          <span className="min-w-0">
            <span className="font-medium">{f.name}</span>
            <span className="muted block text-xs">
              {t("km", { n: f.distanceKm })} · {f.type}
              {f.inout && f.inout !== "없음" ? ` · ${f.inout}` : ""}
              {f.tel ? ` · ${f.tel}` : ""}
              {f.addr ? ` · ${f.addr}` : ""}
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
  );
}
