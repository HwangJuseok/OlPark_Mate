import { LoadingShell } from "@/components/ui/LoadingShell";
import { Sk, SkCard, SkLines, SkPageTitle } from "@/components/ui/Skeleton";
/** 공연 상세 스켈레톤 — 제목 + 카드 3개 */
export default function Loading() {
  return (
    <LoadingShell>
      <SkPageTitle intro={false} />
      <div className="space-y-3">
        <SkCard>
          <div className="flex gap-4">
            <Sk className="h-36 w-24 shrink-0" />
            <SkLines n={4} className="flex-1" />
          </div>
        </SkCard>
        <SkCard lines={3} />
        <SkCard lines={2} />
      </div>
    </LoadingShell>
  );
}
