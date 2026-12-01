export function PageTitle({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="mb-6 mt-2 px-1">
      <h1 className="text-2xl font-bold tracking-tight text-ink-900 lg:text-3xl">{title}</h1>
      {intro ? <p className="mt-2 text-sm leading-relaxed text-ink-700 lg:text-base">{intro}</p> : null}
    </div>
  );
}
