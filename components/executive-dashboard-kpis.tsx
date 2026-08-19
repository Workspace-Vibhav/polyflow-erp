import type { LucideIcon } from "lucide-react";

import type { DashboardKpi, DashboardKpiTone } from "@/lib/dashboard-kpis";
import { Boxes, Factory, Gauge, ShoppingCart } from "@/components/icons";

const toneStyles: Record<
  DashboardKpiTone,
  { icon: LucideIcon; iconClassName: string }
> = {
  blue: { icon: Factory, iconClassName: "bg-[#ecf1f7] text-[#4a6fa5]" },
  amber: { icon: ShoppingCart, iconClassName: "bg-[#fbf0dc] text-[#c98518]" },
  teal: { icon: Boxes, iconClassName: "bg-[#eaf4f1] text-[#2e9e8b]" },
  coral: { icon: Gauge, iconClassName: "bg-[#fbeae9] text-[#ee6461]" },
};

function DashboardKpiCard({ kpi }: { kpi: DashboardKpi }) {
  const { icon: Icon, iconClassName } = toneStyles[kpi.tone];

  return (
    <article className="dashboard-summary-item relative min-w-0 px-4 py-5 sm:px-5">
      <div className="mb-4 flex items-start justify-between">
        <div className={`grid h-8 w-8 place-items-center rounded-lg ${iconClassName}`}>
          <Icon aria-hidden="true" size={17} strokeWidth={1.5} />
        </div>
        {kpi.badge && (
          <span className="rounded-full bg-[#fbeae9] px-[9px] py-[3px] text-[0.64rem] font-semibold tracking-[0.04em] text-[#c33d3a]">
            {kpi.badge}
          </span>
        )}
      </div>
      <div className="text-[0.67rem] font-semibold uppercase tracking-[0.1em] text-[var(--ink-faint)]">
        {kpi.label}
      </div>
      <div className="mt-1.5 text-[1.65rem] font-semibold leading-[1.05] tracking-[-0.035em] text-[var(--ink)] tabular-nums">
        {kpi.value}
        <span className="ml-1 text-[0.92rem] font-normal text-[var(--ink-muted)]">{kpi.unit}</span>
      </div>
      <div className="mt-2 text-[0.75rem] leading-[1.45] text-[var(--ink-muted)]">{kpi.subtitle}</div>
    </article>
  );
}

export function ExecutiveDashboardKpis({ kpis }: { kpis: DashboardKpi[] }) {
  return (
    <section
      aria-labelledby="executive-dashboard-heading"
      className="dashboard-overview-panel"
      style={{
        fontFamily: "var(--font-dm-sans), 'DM Sans', sans-serif",
        letterSpacing: "-0.005em",
      }}
    >
      <header className="dashboard-overview-header">
        <h1
          id="executive-dashboard-heading"
          className="text-balance text-[1.75rem] font-semibold leading-[1.15] tracking-[-0.035em] text-[var(--ink)]"
        >
          Executive dashboard
        </h1>
        <p className="mt-2 max-w-[68ch] text-pretty text-[0.92rem] leading-[1.55] text-[var(--ink-muted)]">
          A management view of demand, production performance, machine availability, aging exposure, and operational exceptions.
        </p>
      </header>

      <div className="dashboard-summary-grid mt-5 overflow-hidden rounded-xl border border-[var(--line)] bg-white">
        {kpis.map((kpi) => (
          <DashboardKpiCard key={kpi.key} kpi={kpi} />
        ))}
      </div>
    </section>
  );
}
