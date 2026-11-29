import { LoadingShell } from "@/components/ui/LoadingShell";
import { Sk, SkCard, SkLines } from "@/components/ui/Skeleton";
/** 홈 스켈레톤 — 행동 문구 카드 + 카드 격자(app/page.tsx 와 같은 배치) */
export default function Loading() {
  return (
    <LoadingShell>
      <section className="card mb-3 p-5 lg:mb-4 lg:p-6" aria-hidden>
        <Sk className="h-4 w-28" />
        <Sk className="mt-3 h-8 w-72 max-w-full" />
        <Sk className="mt-4 h-12 w-full rounded-xl sm:w-64" />
      </section>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:items-start lg:gap-4">
        <div className="contents lg:col-span-2 lg:flex lg:flex-col lg:gap-4">
          <SkCard className="sm:col-span-2" title={false}>
            <Sk className="h-3 w-32" />
            <Sk className="mt-2 h-7 w-[88%]" />
            <SkLines n={2} className="mt-3" />
          </SkCard>
          <SkCard className="sm:col-span-2" lines={4} />
          <SkCard lines={3} />
        </div>
        <div className="contents lg:flex lg:flex-col lg:gap-4">
          <SkCard lines={3} />
          <SkCard>
            <Sk className="h-10 w-40" />
            <SkLines n={2} className="mt-3" />
          </SkCard>
          <SkCard lines={2} />
        </div>
      </div>
    </LoadingShell>
  );
}
