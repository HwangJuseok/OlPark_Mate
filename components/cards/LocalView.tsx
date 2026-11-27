"use client";

import { useTranslations } from "next-intl";
import type { LocalData } from "@/lib/tools/local";
import { PostList } from "./MoreViews";

export function LocalView({ data, limit = 12 }: { data: LocalData; limit?: number }) {
  const t = useTranslations("local");
  return (
    <div className="space-y-3">
      {data.winter !== undefined && (
        <p className={`rounded-lg px-2 py-1 text-xs ${data.winter ? "bg-brand-100 text-brand-700 font-semibold" : "bg-ink-50"}`}>
          ❄ {t("winter")}
          {data.winter ? " ✓" : ""} · 2012~2015 events, notices up to 2021 season (official data)
        </p>
      )}
      {data.tennis && data.tennis.length > 0 && (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="table">
          <table className="w-full text-center text-xs">
            <thead className="muted">
              <tr>
                <th className="py-1 text-left">date</th>
                {[...new Set(data.tennis.map((d) => d.court))].map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...new Set(data.tennis.map((d) => d.date))].slice(0, 7).map((date) => (
                <tr key={date} className="border-t border-[var(--line)]">
                  <td className="py-1 text-left">{date.slice(5)}</td>
                  {data.tennis!.filter((d) => d.date === date).map((d) => (
                    <td key={d.court} className={d.free === 0 ? "text-bad" : d.free >= 3 ? "font-bold text-ok" : ""}>
                      {d.free}/{d.total}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted text-[11px]">free / total courts</p>
        </div>
      )}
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
                • {e.title} <span className="muted text-xs">{e.start ?? e.date}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data.books && (
        <ul className="divide-y divide-[var(--line)]">
          {data.books.map((b) => (
            <li key={b.id} className="py-1.5 text-sm">
              {b.url ? <a href={b.url} target="_blank" rel="noreferrer" className="underline">{b.title}</a> : b.title}
              {b.author && <span className="muted ml-1 text-xs">{b.author}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
