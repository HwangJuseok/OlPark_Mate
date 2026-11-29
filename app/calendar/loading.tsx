import { LoadingShell } from "@/components/ui/LoadingShell";
import { Sk, SkCard, SkPageTitle } from "@/components/ui/Skeleton";
/** 붐빔 캘린더 스켈레톤 — 월 머리 + 7×6 격자 + 고른 날 카드 */
export default function Loading() {
  return (
    <LoadingShell>
      <SkPageTitle />
      <SkCard title={false}>
        <div className="mb-4 flex items-center justify-between">
          <Sk className="h-10 w-10 rounded-full" />
          <Sk className="h-7 w-32" />
          <Sk className="h-10 w-10 rounded-full" />
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 42 }, (_, i) => (
            <Sk key={i} className="aspect-square w-full" />
          ))}
        </div>
      </SkCard>
      <SkCard className="mt-3" lines={3} />
    </LoadingShell>
  );
}
