"use client";

import { buildTransfers } from "@/lib/data/lostTransfer";
import { CrowdGauge, EventList, FaqList, LostEntries, LostList, ParkingView, WeatherView } from "@/components/cards/Cards";
import type { ChatCard } from "@/lib/chat/types";
import type { LostEntry } from "@/lib/data/lostParse";
import type { FaqItem, LostItem } from "@/lib/data/types";
import type { CrowdDay } from "@/lib/tools/crowd";
import type { EventsData } from "@/lib/tools/events";
import type { ParkingData } from "@/lib/tools/parking";
import { ExtraCard } from "./ExtraCards";

/** 도구 결과 → 카드 (공연·주차·날씨·붐빔·유실물·FAQ; 출차·코스·생활체육 등은 ExtraCards) */
export function CardRenderer({ card }: { card: ChatCard }) {
  const d = card.data as Record<string, unknown>;
  const box = (child: React.ReactNode) => <div className="mt-2 rounded-xl border border-[var(--line)] bg-[var(--card)] p-3">{child}</div>;
  switch (card.card) {
    case "events":
      return box(<EventList data={d as unknown as EventsData} limit={4} expandable />);
    case "parking":
      return box(<ParkingView data={d as unknown as ParkingData} />);
    case "weather":
      return box(<WeatherView now={d.now as never} day={d.day as never} hours={d.hours as never} />);
    case "crowd": {
      const days = (d.days as CrowdDay[]) ?? [];
      const top = [...days].sort((a, b) => b.score - a.score)[0];
      return top ? box(<CrowdGauge day={top} />) : null;
    }
    case "lost":
      return box(
        (d.entries as LostEntry[] | undefined)?.length ? (
          // 이관 기록은 도구가 notices 앞에 넣어 주는 이관 안내 글에서 만든다(화면 /lost 와 같은 판정, D-080)
          <LostEntries entries={(d.entries as LostEntry[]).slice(0, 6)} transfers={buildTransfers((d.notices as LostItem[] | undefined) ?? [])} compact />
        ) : (
          <LostList items={((d.items as LostItem[]) ?? []).slice(0, 6)} />
        )
      );
    case "faq":
      return box(<FaqList items={((d.results as FaqItem[]) ?? []).slice(0, 2)} />);
    default:
      return <ExtraCard card={card} />;
  }
}
