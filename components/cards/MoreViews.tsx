"use client";

import { Icon } from "@/components/ui/Icon";
import { Thumb } from "@/components/ui/Thumb";

import { useTranslations } from "next-intl";
import type { BoardPost } from "@/lib/data/types";

export interface CourseData {
  minutes: number;
  stops: { order: number; id: string; name: string; walkToNext: number; highlights: string[]; lawn?: string; photos?: { src: string; title: string; season: string | null; inSeason: boolean }[] }[];
}

export function CourseView({ data }: { data: CourseData }) {
  const tc = useTranslations("common");
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">{tc("aboutMinutes", { n: data.minutes })}</p>
      <ol className="relative ml-3 border-l-2 border-brand-100">
        {data.stops.map((s) => (
          <li key={s.order} className="mb-2 ml-3">
            <span className="absolute -left-[7px] mt-1 h-3 w-3 rounded-full bg-brand-500" aria-hidden />
            <p className="text-sm font-semibold">
              {s.name}
              {s.walkToNext > 0 && <span className="muted ml-1 text-xs font-normal">→ <Icon name="walk" className="inline h-3.5 w-3.5 align-[-2px]" />{tc("minutes", { n: s.walkToNext })}</span>}
            </p>
            {(s.highlights.length > 0 || s.lawn) && <p className="muted text-xs">{[...s.highlights, s.lawn].filter(Boolean).join(" · ")}</p>}
            {s.photos && s.photos.length > 0 && (
              <div className="mt-1 flex gap-1.5">
                {s.photos.map((p) => (
                  <figure key={p.src} className="w-28 shrink-0">
                    <Thumb src={p.src} alt={p.title} width={112} height={80} className="h-20 w-28 rounded-md object-cover" />
                    <figcaption className="muted truncate text-2xs">
                      {p.title}
                      {p.inSeason ? " ✓" : ""}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </li>
        ))}
      </ol>
      <p className="muted text-2xs">{tc("walkApprox")}</p>
    </div>
  );
}

export function PostList({ items, limit = 5 }: { items: BoardPost[]; limit?: number }) {
  return (
    <ul className="divide-y divide-[var(--line)]">
      {items.slice(0, limit).map((p) => (
        <li key={p.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
          {p.url ? (
            <a href={p.url} target="_blank" rel="noreferrer" className="truncate underline-offset-2 hover:underline">
              {p.category ? <span className="muted mr-1 text-xs">[{p.category}]</span> : null}
              {p.title}
            </a>
          ) : (
            <span className="truncate">{p.title}</span>
          )}
          <span className="muted shrink-0 text-xs">{p.date}</span>
        </li>
      ))}
    </ul>
  );
}
