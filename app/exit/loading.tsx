import { LoadingShell } from "@/components/ui/LoadingShell";
import { Sk, SkCard, SkLines, SkPageTitle } from "@/components/ui/Skeleton";
/** 출차 예보 스켈레톤 — 제목 + 공연 선택 카드 + 결과 카드 2개 */
export default function Loading() {
  return (
    <LoadingShell>
      <SkPageTitle />
      <div className="space-y-3">
        <SkCard title={false}>
          <Sk className="h-11 w-full rounded-xl" />
          <div className="mt-3 flex gap-2">
            <Sk className="h-9 w-28 rounded-xl" />
            <Sk className="h-9 w-28 rounded-xl" />
          </div>
        </SkCard>
        <SkCard>
          <Sk className="h-10 w-48" />
          <SkLines n={3} className="mt-3" />
        </SkCard>
        <SkCard>
          <Sk className="h-40 w-full" />
        </SkCard>
      </div>
    </LoadingShell>
  );
}
