import { LoadingShell } from "@/components/ui/LoadingShell";
import { Sk, SkCard, SkLines, SkPageTitle } from "@/components/ui/Skeleton";
/**
 * 운영자 스켈레톤 — 대시보드 모양(예보 카드의 입력 줄·요약·그래프 + 아래 카드). 입장 직후와 날짜를 바꿔 다시 볼 때 뜬다(F-04).
 * 로그인 화면은 바로 그려지므로 스켈레톤이 보일 틈이 거의 없다. 응답은 캐시하지 않는다(force-dynamic 그대로)
 */
export default function Loading() {
  return (
    <LoadingShell>
      <SkPageTitle intro={false} />
      <div className="space-y-3">
        <SkCard>
          <div className="grid gap-3 sm:grid-cols-3">
            <Sk className="h-11" />
            <Sk className="h-11" />
            <Sk className="h-11" />
          </div>
          <SkLines n={3} className="mt-4" />
          <Sk className="mt-4 h-40 w-full" />
        </SkCard>
        <SkCard lines={5} />
        <SkCard lines={4} />
      </div>
    </LoadingShell>
  );
}
