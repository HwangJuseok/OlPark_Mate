"use client";

import { CourseView, PostList, type CourseData } from "@/components/cards/MoreViews";
import type { ChatCard } from "@/lib/chat/types";
import type { BoardPost } from "@/lib/data/types";
import { LocalCard } from "./LocalCard";

export function MoreCards({ card }: { card: ChatCard }) {
  const box = (c: React.ReactNode) => <div className="mt-2 rounded-xl border border-[var(--line)] bg-[var(--card)] p-3">{c}</div>;
  if (card.card === "course") return box(<CourseView data={card.data as CourseData} />);
  if (card.card === "notices") return box(<PostList items={(card.data as { items: BoardPost[] }).items} />);
  if (card.card === "local") return box(<LocalCard data={card.data} />);
  return null;
}
