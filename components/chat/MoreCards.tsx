"use client";

import { useTranslations } from "next-intl";
import {
  CourseView,
  PostList,
  type CourseData,
} from "@/components/cards/MoreViews";
import type { ChatCard } from "@/lib/chat/types";
import type { BoardPost } from "@/lib/data/types";
import { LocalCard } from "./LocalCard";

export function MoreCards({ card }: { card: ChatCard }) {
  const t = useTranslations("local");
  const box = (c: React.ReactNode) => (
    <div className="mt-2 rounded-xl border border-[var(--line)] bg-[var(--card)] p-3">
      {c}
    </div>
  );
  if (card.card === "course")
    return box(<CourseView data={card.data as CourseData} />);
  if (card.card === "notices")
    return box(
      <PostList items={(card.data as { items: BoardPost[] }).items} />,
    );
  if (card.card === "local") return box(<LocalCard data={card.data} />);
  if (card.card === "facilities") {
    const d = card.data as {
      items: {
        id: string;
        type: string;
        place: string;
        detail?: string;
        note?: string;
        map?: string;
      }[];
    };
    return box(
      <ul className="divide-y divide-[var(--line)] text-sm">
        {d.items.slice(0, 8).map((f) => (
          <li
            key={f.id}
            className="flex items-center justify-between gap-2 py-1.5"
          >
            <span className="min-w-0">
              <b>{f.place}</b> <span className="muted text-xs">{f.detail}</span>
              {f.note && (
                <span className="ml-1 text-xs text-brand-600">({f.note})</span>
              )}
            </span>
            {f.map && (
              <a
                href={f.map}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 text-xs text-ink-600 underline"
              >
                {t("map")} ↗
              </a>
            )}
          </li>
        ))}
      </ul>,
    );
  }
  return null;
}
