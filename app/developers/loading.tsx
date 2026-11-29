import { LoadingShell } from "@/components/ui/LoadingShell";
import { Sk, SkCard, SkPageTitle } from "@/components/ui/Skeleton";
/** 개발자·MCP 스켈레톤 — 코드 블록 카드들 */
export default function Loading() {
  return (
    <LoadingShell>
      <SkPageTitle />
      <div className="space-y-3">
        <SkCard>
          <Sk className="h-10 w-full" />
        </SkCard>
        <SkCard>
          <Sk className="h-10 w-full" />
          <Sk className="mt-3 h-24 w-full" />
        </SkCard>
        <SkCard lines={4} />
      </div>
    </LoadingShell>
  );
}
