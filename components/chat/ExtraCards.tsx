"use client";

import { CompareView, TripView } from "@/components/exit/ExitViews";
import { WaitChart } from "@/components/exit/WaitChart";
import type { ChatCard } from "@/lib/chat/types";
import type { ExitPrediction, TripPlan } from "@/lib/tools/exit";
import { MoreCards } from "./MoreCards";

/** 출차·귀가 카드 + 이후 단계 카드(MoreCards) */
export function ExtraCard({ card }: { card: ChatCard }) {
  const box = (c: React.ReactNode) => <div className="mt-2 rounded-xl border border-[var(--line)] bg-[var(--card)] p-3">{c}</div>;
  if (card.card === "exit") {
    const p = card.data as ExitPrediction;
    return box(
      <>
        <CompareView pred={p} />
        <WaitChart minutes={p.minutes} p50={p.waitP50} p90={p.waitP90} highlight={p.at.arrive ?? p.at.minute} />
      </>
    );
  }
  if (card.card === "trip") return box(<TripView plan={(card.data as { plan: TripPlan }).plan} />);
  return <MoreCards card={card} />;
}
