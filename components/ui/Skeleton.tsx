/**
 * 스켈레톤 조각 — 실제 화면과 같은 자리·크기의 회색 면(loading.tsx 용). 색·모서리·반짝임은 globals.css 의 .skeleton(토큰만 사용,
 * prefers-reduced-motion 이면 멈춤). 스크린리더 안내는 LoadingShell 이 맡으므로 조각은 aria-hidden.
 */
export function Sk({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden />;
}

const W = ["w-[92%]", "w-[76%]", "w-[64%]", "w-[84%]"];
export function SkLines({ n = 3, className = "" }: { n?: number; className?: string }) {
  return (
    <div className={`space-y-2 ${className}`} aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <Sk key={i} className={`h-4 ${W[i % W.length]}`} />
      ))}
    </div>
  );
}

/** 카드 모양(제목 줄 + 본문 줄). children 을 주면 본문 대신 그것을 그린다 */
export function SkCard({ title = true, lines = 3, className = "", children }: { title?: boolean; lines?: number; className?: string; children?: React.ReactNode }) {
  return (
    <section className={`card min-w-0 p-5 ${className}`} aria-hidden>
      {title && <Sk className="mb-3 h-5 w-32" />}
      {children ?? <SkLines n={lines} />}
    </section>
  );
}

export function SkPageTitle({ intro = true }: { intro?: boolean }) {
  return (
    <div className="mt-1 mb-4 px-1" aria-hidden>
      <Sk className="h-8 w-48 max-w-full" />
      {intro && <Sk className="mt-2 h-4 w-80 max-w-full" />}
    </div>
  );
}
