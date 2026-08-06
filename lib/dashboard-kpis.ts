import { formatCurrency, formatNumber } from "@/lib/format";

export type DashboardKpiTone = "blue" | "amber" | "teal" | "coral";

export type DashboardKpi = {
  key: "frozen-demand" | "mrp-purchase" | "raw-stock" | "monthly-output";
  label: string;
  value: string;
  unit: "T";
  subtitle: string;
  tone: DashboardKpiTone;
  badge?: string;
};

export type DashboardKpiInput = {
  salesTon: number;
  salesPlanName?: string;
  netPurchaseTon: number;
  estimatedCost: number;
  rawMaterialTon: number;
  activeLots: number;
  monthlyOutputTon: number;
  periodLabel: string;
  abnormalCount: number;
};

export function buildDashboardKpis(input: DashboardKpiInput): DashboardKpi[] {
  return [
    {
      key: "frozen-demand",
      label: "Frozen sales demand",
      value: formatNumber(input.salesTon),
      unit: "T",
      subtitle: input.salesPlanName || "No approved sales plan",
      tone: "blue",
    },
    {
      key: "mrp-purchase",
      label: "MRP net purchase",
      value: formatNumber(input.netPurchaseTon),
      unit: "T",
      subtitle: `Estimated ${formatCurrency(input.estimatedCost)}`,
      tone: "amber",
    },
    {
      key: "raw-stock",
      label: "Raw material stock",
      value: formatNumber(input.rawMaterialTon),
      unit: "T",
      subtitle: `${input.activeLots} active lots`,
      tone: "teal",
    },
    {
      key: "monthly-output",
      label: "Monthly output",
      value: formatNumber(input.monthlyOutputTon),
      unit: "T",
      subtitle: `${input.periodLabel} · ${input.abnormalCount} abnormal-loss records`,
      tone: "coral",
      ...(input.monthlyOutputTon === 0 ? { badge: "No entries" } : {}),
    },
  ];
}
