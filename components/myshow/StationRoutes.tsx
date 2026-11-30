"use client";

import { useLocale, useTranslations } from "next-intl";
import { kakaoRoute, stationPoint, venueAccess } from "@/lib/data/venueAccess";
import { Icon } from "@/components/ui/Icon";
import { stationName } from "@/lib/map/stationNames";
import type { Lang } from "@/lib/tools/types";
import { VENUE_MAP } from "@/lib/data/venues";

/**
 * 역에서 공연장까지 걷는 길(TMAP 보행자 경로) — 가까운 역 2곳을 먼저, 나머지 역은 '더 보기'로. 각 역의 계단 없는 길(엘리베이터·리프트에서 출발).
 * '길 보기'는 카카오맵 길찾기로 넘긴다(출발: 역 또는 엘리베이터 좌표, 도착: 공연장 좌표).
 */
export function StationRoutes({
  venue,
  compact = false,
}: {
  venue?: string;
  compact?: boolean;
}) {
  const t = useTranslations("access");
  const locale = useLocale();
  const a = venueAccess(venue);
  const v = venue ? VENUE_MAP[venue] : undefined;
  if (!a || !v) return null;
  const vName = locale === "ko" ? v.nameKo : v.nameEn;
  const dest = { name: v.nameKo, lat: a.lat, lon: a.lon };
  const row = (r: (typeof a.routes)[number]) => {
          const st = stationPoint(r.station);
          const stName = stationName(r.station, locale as Lang);
          return (
            <li
              key={r.station}
              className="flex items-center justify-between gap-3 py-2"
            >
              <span className="min-w-0 text-sm">
                <span className="font-semibold text-ink-900">
                  {t("walk", {
                    st: stName,
                    lines: r.lines,
                    min: r.timeMin,
                    m: r.distanceM.toLocaleString(),
                  })}
                </span>
                {r.stepFree && (
                  <span className="muted block text-xs">
                    <Icon name="access" className="mr-0.5 inline h-3.5 w-3.5 align-[-2px]" />
                    {t(
                      r.stepFree.via === "lift" ? "stepFreeLift" : "stepFree",
                      { min: r.stepFree.timeMin },
                    )}{" "}
                    <a
                      href={kakaoRoute(
                        {
                          name: `${r.station}역 ${r.stepFree.via === "lift" ? "리프트" : "엘리베이터"}`,
                          ...r.stepFree.from,
                        },
                        dest,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-brand-700 underline-offset-2 hover:underline"
                    >
                      {t("route")} ↗
                    </a>
                  </span>
                )}
              </span>
              {st && (
                <a
                  href={kakaoRoute(
                    { name: `${r.station}역`, lat: st.lat, lon: st.lon },
                    dest,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="chip shrink-0 text-2xs"
                  aria-label={`${stName} → ${vName} ${t("route")}`}
                >
                  {t("route")} ↗
                </a>
              )}
            </li>
          );
        };
  return (
    <div>
      {!compact && (
        <p className="text-xs font-semibold text-ink-800">{t("title")}</p>
      )}
      <ul className="mt-1 divide-y divide-[var(--line)]">
        {a.routes.slice(0, 2).map(row)}
      </ul>
      {/* 나머지 역(몽촌토성·한성백제 등)은 접어 둔다 — 저장본에 있는 역만 나온다(F-14) */}
      {a.routes.length > 2 && (
        <details className="group">
          <summary className="tap flex min-h-11 cursor-pointer items-center text-xs font-semibold text-brand-700">
            {t("more", { n: a.routes.length - 2 })}
          </summary>
          <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)]">{a.routes.slice(2).map(row)}</ul>
        </details>
      )}
      <p className="muted mt-0.5 text-2xs">{t("note")}</p>
    </div>
  );
}
