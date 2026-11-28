"use client";

import { LocalView } from "@/components/cards/LocalView";
import type { LocalData } from "@/lib/tools/local";

export function LocalCard({ data }: { data: unknown }) {
  return <LocalView data={data as LocalData} limit={3} />;
}
