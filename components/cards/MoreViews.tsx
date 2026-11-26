"use client";

import type { BoardPost } from "@/lib/data/types";

export interface CourseData {
  minutes: number;
  stops: { order: number; id: string; name: string; walkToNext: number; highlights: string[]; lawn?: string }[];
}

export function CourseView({ data }: { data: CourseData }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">≈ {data.minutes}′</p>
      <ol className="relative ml-3 border-l-2 border-orange-100">
        {data.stops.map((s) => (
          <li key={s.order} className="mb-2 ml-3">
            <span className="absolute -left-[7px] mt-1 h-3 w-3 rounded-full bg-orange-600" aria-hidden />
            <p className="text-sm font-semibold">
              {s.name}
              {s.walkToNext > 0 && <span className="muted ml-1 text-xs font-normal">→ 🚶{s.walkToNext}′</span>}
            </p>
            {(s.highlights.length > 0 || s.lawn) && <p className="muted text-xs">{[...s.highlights, s.lawn].filter(Boolean).join(" · ")}</p>}
          </li>
        ))}
      </ol>
      <p className="muted text-[11px]">🚶 walking times are approximate (assumption)</p>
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
