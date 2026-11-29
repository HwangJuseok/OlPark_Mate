import { LoadingShell } from "@/components/ui/LoadingShell";
import { Sk, SkCard } from "@/components/ui/Skeleton";
/** AI 도우미 스켈레톤 — 대화 상자(말풍선 + 입력창) */
export default function Loading() {
  return (
    <LoadingShell className="pt-1">
      <SkCard title={false}>
        <Sk className="h-7 w-40" />
        <div className="mt-4 space-y-3">
          <Sk className="h-16 w-[80%] rounded-2xl" />
          <Sk className="ml-auto h-10 w-[55%] rounded-2xl" />
          <Sk className="h-20 w-[85%] rounded-2xl" />
        </div>
        <div className="mt-4 flex gap-2">
          <Sk className="h-11 flex-1 rounded-xl" />
          <Sk className="h-11 w-20 rounded-xl" />
        </div>
      </SkCard>
    </LoadingShell>
  );
}
