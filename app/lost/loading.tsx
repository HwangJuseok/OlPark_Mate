import { LoadingShell } from "@/components/ui/LoadingShell";
import { Sk, SkCard, SkLines, SkPageTitle } from "@/components/ui/Skeleton";
/** 유실물 스켈레톤 — 검색 카드 + 물건 목록 */
export default function Loading() {
  return (
    <LoadingShell>
      <SkPageTitle />
      <SkCard title={false}>
        <div className="flex gap-2">
          <Sk className="h-10 flex-1" />
          <Sk className="h-10 w-36" />
          <Sk className="h-10 w-12" />
        </div>
      </SkCard>
      <SkCard className="mt-3">
        <div className="space-y-3">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Sk className="h-10 w-10 shrink-0 rounded-full" />
              <SkLines n={2} className="flex-1" />
            </div>
          ))}
        </div>
      </SkCard>
    </LoadingShell>
  );
}
