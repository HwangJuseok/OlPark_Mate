import { LoadingShell } from "@/components/ui/LoadingShell";
import { Sk, SkCard, SkLines, SkPageTitle } from "@/components/ui/Skeleton";
/** 좌석 시야 스켈레톤 — 공연장 선택 + 3D 영역(같은 높이) */
export default function Loading() {
  return (
    <LoadingShell>
      <SkPageTitle />
      <SkCard title={false}>
        <div className="mb-3 flex gap-2">
          <Sk className="h-9 w-32 rounded-full" />
          <Sk className="h-9 w-32 rounded-full" />
          <Sk className="h-9 w-32 rounded-full" />
        </div>
        <Sk className="h-[24rem] w-full rounded-2xl" />
        <SkLines n={2} className="mt-3" />
      </SkCard>
    </LoadingShell>
  );
}
