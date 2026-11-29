import { LoadingShell } from "@/components/ui/LoadingShell";
import { Sk, SkCard, SkPageTitle } from "@/components/ui/Skeleton";
/** 더보기 스켈레톤 — 바로가기 격자 + 설정 카드 */
export default function Loading() {
  return (
    <LoadingShell>
      <SkPageTitle intro={false} />
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => (
          <li key={i} className="card flex flex-col items-center gap-2 p-5">
            <Sk className="h-8 w-8 rounded-full" />
            <Sk className="h-4 w-20" />
          </li>
        ))}
      </ul>
      <SkCard className="mt-4" lines={2} />
    </LoadingShell>
  );
}
