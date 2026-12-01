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
    type F = {
      id: string;
      type: string;
      place: string;
      detail?: string;
      note?: string;
      map?: string;
      walk?: { meters: number; minutes: number };
    };
    const d = card.data as { items: F[]; nearest?: F[] };
    // 기준점(허락한 위치·내 공연장)이 있으면 문장과 같은 가까운 3곳만, 전체 목록은 '전체 보기'에 접어 둔다(2026-12-01)
    if (d.nearest?.length)
      return box(
        <>
          <ol className="divide-y divide-[var(--line)] text-sm">
            {d.nearest.map((f, i) => (
              <li key={f.id} className="flex items-center justify-between gap-2 py-1.5">
                <span className="min-w-0">
                  <b>
                    {"①②③"[i]} {f.place}
                  </b>{" "}
                  <span className="muted text-xs">{f.detail}</span>
                  {f.walk && <span className="block text-xs text-ink-800">{t("nearestWalk", { m: f.walk.meters.toLocaleString("en-US"), min: f.walk.minutes })}</span>}
                </span>
                {f.map && (
                  <a href={f.map} target="_blank" rel="noreferrer" className="shrink-0 text-xs text-ink-600 underline">
                    {t("map")} ↗
                  </a>
                )}
              </li>
            ))}
          </ol>
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer text-xs font-semibold text-brand-700">{t("showAll", { n: d.items.length })}</summary>
            <ul className="mt-1 divide-y divide-[var(--line)]">
              {d.items.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-2 py-1.5">
                  <span className="min-w-0">
                    <b>{f.place}</b> <span className="muted text-xs">{f.detail}</span>
                  </span>
                  {f.map && (
                    <a href={f.map} target="_blank" rel="noreferrer" className="shrink-0 text-xs text-ink-600 underline">
                      {t("map")} ↗
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </details>
        </>,
      );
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
