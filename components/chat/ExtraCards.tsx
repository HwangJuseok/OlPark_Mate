"use client";

import type { ChatCard } from "@/lib/chat/types";

/** 이후 단계에서 추가되는 도구 카드(출차·귀가·코스·주민·공지 등) */
export function ExtraCard({ card }: { card: ChatCard }) {
  void card;
  return null;
}
