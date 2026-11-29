import { LoadingShell } from "@/components/ui/LoadingShell";
import { Sk, SkCard, SkLines, SkPageTitle } from "@/components/ui/Skeleton";
/** 생활체육 스켈레톤 — 탭 칩 줄 + 목록 카드 */
export default function Loading() {
  return (
    <LoadingShell>
      <SkPageTitle />
      <div className="-mx-4 mb-3 flex gap-2 overflow-hidden px-4 pb-1" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <Sk key={i} className="h-9 w-24 shrink-0 rounded-full" />
        ))}
      </div>
      <SkCard>
        <div className="space-y-4">
          {Array.from({ length: 4 }, (_, i) => (
            <SkLines key={i} n={2} />
          ))}
        </div>
      </SkCard>
    </LoadingShell>
  );
}
