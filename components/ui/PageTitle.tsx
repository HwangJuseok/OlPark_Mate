export function PageTitle({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="mb-4 mt-2">
      <h1 className="text-2xl font-bold tracking-tight text-navy-900">{title}</h1>
      {intro ? <p className="muted mt-1 text-sm leading-relaxed">{intro}</p> : null}
    </div>
  );
}
