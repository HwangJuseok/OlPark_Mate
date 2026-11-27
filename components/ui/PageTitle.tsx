export function PageTitle({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="mb-4 mt-1 px-1">
      <h1 className="text-[24px] font-bold tracking-tight text-ink-900">{title}</h1>
      {intro ? <p className="mt-1 text-[15px] leading-relaxed text-ink-700">{intro}</p> : null}
    </div>
  );
}
