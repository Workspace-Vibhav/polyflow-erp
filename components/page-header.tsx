export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return <header className="mb-8 flex flex-col gap-5 border-b border-[var(--line)] pb-6 lg:flex-row lg:items-start lg:justify-between">
    <div className="min-w-0">
      <h1 className="text-balance text-[1.75rem] font-bold leading-[1.15] tracking-[-0.035em] text-[var(--ink)]">{title}</h1>
      {description && <p className="mt-2 max-w-[68ch] text-pretty text-[0.92rem] leading-[1.55] text-[var(--ink-muted)]">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-3 lg:justify-end">{actions}</div>}
  </header>;
}
