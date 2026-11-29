import { LoadingShell } from "@/components/ui/LoadingShell";
import { Sk, SkCard, SkPageTitle } from "@/components/ui/Skeleton";
/** 운영자 스켈레톤(로그인 화면 모양) — 응답은 캐시하지 않는다(force-dynamic 그대로) */
export default function Loading() {
  return (
    <LoadingShell>
      <SkPageTitle />
      <SkCard title={false}>
        <Sk className="h-10 w-full sm:w-80" />
        <Sk className="mt-3 h-10 w-32 rounded-xl" />
      </SkCard>
    </LoadingShell>
  );
}
