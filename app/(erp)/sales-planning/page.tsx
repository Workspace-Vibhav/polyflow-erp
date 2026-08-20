"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, CalendarRange, X } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { createSeededBomWorkspace } from "@/lib/bom-demo";
import { calculateBomMetrics, calculateMaterialRequirement } from "@/lib/bom";

type Grade = { id: string; code: string; name: string };
type Line = {
  id: string;
  salesperson: string;
  grade: Grade;
  gradeId: string;
  quantityTon: number;
  actualTon: number;
  deliveryDate: string;
  customerRegion?: string;
  customerName?: string;
  notes?: string;
};
type Plan = {
  id: string;
  month: string;
  name: string;
  status: string;
  lines: Line[];
  createdBy: { name: string };
};
type SalesPlanningData = {
  plans: Plan[];
  grades: Grade[];
  fgInventoryByGrade: Record<string, number>;
};
type GradeReportRow = {
  code: string;
  name: string;
  salespeople: Set<string>;
  targetTon: number;
  achievedTon: number;
  fgInventoryTon: number;
  balanceTon: number;
  firstDelivery: string;
  lastDelivery: string;
};
type PersonReportRow = {
  salesperson: string;
  grades: Set<string>;
  targetTon: number;
  achievedTon: number;
  fgAllocatedTon: number;
  balanceTon: number;
  firstDelivery: string;
};
type SalesPlanningReport = {
  allocationByLine: Map<string, number>;
  gradeRows: GradeReportRow[];
  personRows: PersonReportRow[];
  targetTon: number;
  fgAppliedTon: number;
  balanceTon: number;
  achievedTon: number;
};
type ViewMode = "grade" | "person";
type BomOption = { id: string; label: string };
type PendingBomSelection = { gradeCode: string; recipeId: string; targetTon: number };

const SEEDED_BOM_WORKSPACE = createSeededBomWorkspace();
const SEEDED_BOM_OPTIONS = Object.fromEntries(
  SEEDED_BOM_WORKSPACE.grades.map((grade) => [
    grade.code,
    grade.recipes.map((recipe) => ({
      id: recipe.id,
      label: `${recipe.version} · ${recipe.status === "Active" ? "Default" : "Draft"}`,
    })),
  ]),
) as Record<string, BomOption[]>;

function bomOptionsForGrade(gradeCode: string): BomOption[] {
  return SEEDED_BOM_OPTIONS[gradeCode] || [{ id: `${gradeCode.toLowerCase()}-v1`, label: "V1 · Default" }];
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function BomImpactDialog({
  selection,
  onCancel,
  onConfirm,
}: {
  selection: PendingBomSelection;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onCancel]);

  const grade = SEEDED_BOM_WORKSPACE.grades.find((item) => item.code === selection.gradeCode);
  const recipe = grade?.recipes.find((item) => item.id === selection.recipeId);
  if (!grade || !recipe) return null;

  const metrics = calculateBomMetrics({
    sellingPricePerKg: grade.sellingPricePerKg,
    targetTon: selection.targetTon,
    lines: recipe.lines.map((line) => ({
      qtyPerTonKg: line.qtyPerTonKg,
      ratePerKg: line.material.baseRatePerKg,
    })),
  });
  const requirements = recipe.lines.map((line) => calculateMaterialRequirement({
    qtyPerTonKg: line.qtyPerTonKg,
    targetTon: selection.targetTon,
    inventoryKg: SEEDED_BOM_WORKSPACE.rawInventoryByMaterial[line.materialId] || 0,
  }));
  const requiredKg = requirements.reduce((sum, item) => sum + item.requiredKg, 0);
  const shortfallKg = requirements.reduce((sum, item) => sum + item.shortfallKg, 0);
  const coverage = requiredKg ? ((requiredKg - shortfallKg) / requiredKg) * 100 : 100;
  const maxLeadTime = Math.max(0, ...recipe.lines.map((line) => line.material.leadTimeDays));
  const leadRisk = maxLeadTime >= 8 ? "High" : maxLeadTime >= 5 ? "Medium" : maxLeadTime ? "Low" : "None";
  const riskTone = leadRisk === "High" ? "bg-[#FBEAE9] text-[#C33D3A]" : leadRisk === "Medium" ? "bg-[#FBF0DC] text-[#B27716]" : "bg-[#EAF4F1] text-[#1F7A6A]";

  const ImpactRow = ({ label, value, tone = "text-[#212429]" }: { label: string; value: string; tone?: string }) => (
    <div className="flex items-center justify-between gap-5 py-2 text-sm">
      <span className="text-[#A3A9B3]">{label}</span>
      <strong className={`text-right font-semibold tabular-nums ${tone}`}>{value}</strong>
    </div>
  );

  return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/20 p-4 sm:justify-end sm:p-7" role="presentation" onMouseDown={onCancel}>
    <section className="w-full max-w-[350px] rounded-2xl bg-white p-6 shadow-[0_20px_60px_rgba(24,28,34,.18)]" role="dialog" aria-modal="true" aria-labelledby="sales-bom-impact-title" onMouseDown={(event) => event.stopPropagation()}>
      <header className="mb-3 flex items-start justify-between gap-4">
        <div>
          <div className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-[#A3A9B3]">BOM impact</div>
          <h2 id="sales-bom-impact-title" className="mt-1 text-lg font-semibold tracking-[-0.02em] text-[#212429]">{grade.code} · {recipe.version}</h2>
          <p className="mt-1 text-xs text-[#666D78]">{grade.name} · {formatTon(selection.targetTon)} target</p>
        </div>
        <button type="button" aria-label="Close BOM impact" onClick={onCancel} className="grid h-8 w-8 place-items-center rounded-full bg-[#F6F6F4] text-[#666D78] hover:text-[#212429]"><X size={15} /></button>
      </header>

      <div className="border-t border-[#EDEDEB] pt-2">
        <ImpactRow label="Selected version" value={recipe.version} />
        <ImpactRow label="Material cost / T" value={formatCurrency(metrics.costPerTon)} />
        <ImpactRow label="RM availability" value={`${coverage.toFixed(0)}%`} tone={coverage >= 90 ? "text-[#1F7A6A]" : coverage >= 75 ? "text-[#B27716]" : "text-[#C33D3A]"} />
        <ImpactRow label="Purchase needed" value={`${(shortfallKg / 1000).toFixed(1)} T`} tone={shortfallKg ? "text-[#B95F24]" : "text-[#1F7A6A]"} />
        <div className="flex items-center justify-between gap-5 py-2 text-sm"><span className="text-[#A3A9B3]">Lead-time risk</span><strong className={`rounded-full px-3 py-1 text-xs font-semibold ${riskTone}`}>{leadRisk}</strong></div>
      </div>

      <div className="mt-3 border-t border-[#EDEDEB] pt-3">
        <div className="mb-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-[#A3A9B3]">At {formatTon(selection.targetTon)} production</div>
        <ImpactRow label="Material spend" value={formatCurrency(metrics.targetCost)} />
        <ImpactRow label="Gross margin" value={`${metrics.grossMarginPct.toFixed(1)}%`} tone={metrics.grossMarginPct >= 20 ? "text-[#1F7A6A]" : "text-[#B95F24]"} />
      </div>

      <div className="mt-4 flex gap-2 border-t border-[#EDEDEB] pt-4">
        <button type="button" onClick={onCancel} className="min-h-10 flex-1 rounded-lg border border-[#E2E3E0] bg-white px-4 text-sm font-semibold text-[#666D78] hover:border-[#A3A9B3]">Cancel</button>
        <button type="button" onClick={onConfirm} className="min-h-10 flex-1 rounded-lg bg-[#2E3238] px-4 text-sm font-semibold text-white hover:bg-[#1B1E22]">Use this BOM</button>
      </div>
    </section>
  </div>;
}

async function fetchSalesPlanningData(): Promise<SalesPlanningData> {
  const response = await fetch("/api/sales-plans", { cache: "no-store" });
  const data = await response.json() as any;
  if (!response.ok) throw new Error(data.error || "Unable to load sales planning data");
  return {
    plans: data.plans || [],
    grades: data.grades || [],
    fgInventoryByGrade: data.fgInventoryByGrade || {},
  };
}

const percent = (actual: number, target: number) => target > 0 ? Math.min(100, (actual / target) * 100) : 0;
const dateOnly = (value: string) => new Date(value).toISOString().slice(0, 10);

const HAIRLINE = "#EDEDEB";

function formatTon(value: number) {
  return `${value.toFixed(1)} T`;
}

function InfoPill({ label }: { label: string }) {
  return <span className="text-[1rem] font-semibold tracking-[-0.015em] text-[var(--ink)]">{label}</span>;
}

function MetricTabs({
  options,
  active,
  onChange,
}: {
  options: string[];
  active: string;
  onChange?: (value: string) => void;
}) {
  return <div className="flex flex-wrap items-center gap-3.5 text-[0.72rem] font-medium text-[#A3A9B3]">
    {options.map((option) => <button
      key={option}
      type="button"
      disabled={!onChange}
      onClick={() => onChange?.(option)}
      className={`border-b-[1.5px] pb-1 transition-[color,border-color] duration-150 ${active === option ? "border-[#212429] font-semibold text-[#212429]" : "border-transparent hover:text-[#666D78]"}`}
    >{option}</button>)}
  </div>;
}

function FlowBar({ committed, produced, stock }: { committed: number; produced: number; stock: number }) {
  const total = Math.max(committed, 1);
  const remaining = Math.max(committed - produced - stock, 0);
  return <div
    className="flex h-3 overflow-hidden rounded-full bg-[#E2E3E0]"
    role="img"
    aria-label={`${formatTon(committed)} committed: ${formatTon(produced)} produced, ${formatTon(remaining)} remaining, ${formatTon(stock)} covered by finished-goods stock`}
  >
    <span className="h-full rounded-l-full bg-[#2E9E8B]" style={{ width: `${(produced / total) * 100}%` }} />
    <span className="h-full bg-[#E2E3E0]" style={{ width: `${(remaining / total) * 100}%` }} />
    <span className="h-full rounded-r-full bg-[#E9A02F]" style={{ width: `${(stock / total) * 100}%` }} />
  </div>;
}

function GradeBar({ target, achieved, stock }: { target: number; achieved: number; stock: number }) {
  const total = Math.max(target, 1);
  const remaining = Math.max(target - achieved - stock, 0);
  return <div className="flex h-2.5 w-full overflow-hidden rounded-full">
    <span className="h-full bg-[#2E9E8B]" style={{ width: `${(achieved / total) * 100}%` }} />
    <span className="h-full bg-[#E2E3E0]" style={{ width: `${(remaining / total) * 100}%` }} />
    <span className="h-full border border-[#E9A02F] border-l-0 bg-[#FBF0DC]" style={{ width: `${(stock / total) * 100}%` }} />
  </div>;
}

function PaceChart({ target, actual, day, daysInMonth }: { target: number; actual: number; day: number; daysInMonth: number }) {
  const x0 = 44;
  const x1 = 646;
  const y0 = 168;
  const y1 = 8;
  const safeTarget = Math.max(target, 1);
  const endDay = Math.max(1, Math.min(day, daysInMonth));
  const endX = x0 + ((endDay - 1) / Math.max(daysInMonth - 1, 1)) * (x1 - x0);
  const endY = y0 - Math.min(actual / safeTarget, 1) * (y0 - y1);
  const paceAtDay = target * (endDay / Math.max(daysInMonth, 1));
  const paceY = y0 - Math.min(paceAtDay / safeTarget, 1) * (y0 - y1);
  const shape = [0, 0.04, 0.07, 0.08, 0.14, 0.16, 0.23, 0.24, 0.34, 0.46, 0.62, 1];
  const points = shape.map((progress, index) => {
    const x = x0 + (index / (shape.length - 1)) * (endX - x0);
    const y = y0 - Math.min((actual * progress) / safeTarget, 1) * (y0 - y1);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const linePoints = points.join(" ");
  const areaPath = `M${x0},${y0} L${linePoints} L${endX.toFixed(1)},${y0} Z`;
  const tickDays = [1, 8, 15, 22, daysInMonth];

  return <svg viewBox="0 0 660 210" className="h-auto w-full" role="img" aria-label={`Cumulative production is ${formatTon(actual)} on day ${endDay}, against a required pace of ${formatTon(paceAtDay)}.`}>
    <defs>
      <linearGradient id="pace-fill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#2E9E8B" stopOpacity=".16" />
        <stop offset="100%" stopColor="#2E9E8B" stopOpacity="0" />
      </linearGradient>
    </defs>
    <g stroke={HAIRLINE} strokeWidth="1">
      {[8, 48, 88, 128, 168].map((y) => <line key={y} x1="44" y1={y} x2="646" y2={y} />)}
    </g>
    <g fill="#A3A9B3" fontSize="10" fontFamily="DM Sans, sans-serif" textAnchor="end">
      {[target, target * .75, target * .5, target * .25, 0].map((value, index) => <text key={index} x="34" y={11 + index * 40}>{`${value.toFixed(0)}T`}</text>)}
    </g>
    <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="#A3A9B3" strokeWidth="1.5" strokeDasharray="4 5" strokeLinecap="round" />
    <text x="612" y="22" fill="#A3A9B3" fontSize="10" fontFamily="DM Sans, sans-serif" textAnchor="end">Required pace</text>
    <line x1={endX} y1={paceY} x2={endX} y2={endY} stroke="#EE6461" strokeWidth="1.5" strokeDasharray="3 3" />
    <circle cx={endX} cy={paceY} r="3" fill="#A3A9B3" />
    <path fill="url(#pace-fill)" d={areaPath} />
    <polyline fill="none" stroke="#2E9E8B" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={linePoints} />
    <circle cx={endX} cy={endY} r="5" fill="#2E9E8B" stroke="#fff" strokeWidth="2.5" />
    <text x={Math.min(endX + 12, 588)} y={Math.max(endY - 2, 16)} fill="#212429" fontSize="11" fontWeight="600" fontFamily="DM Sans, sans-serif">{formatTon(actual)}</text>
    <g fill="#A3A9B3" fontSize="10" fontFamily="DM Sans, sans-serif" textAnchor="middle">
      {tickDays.map((tick, index) => <text key={tick} x={x0 + (index / (tickDays.length - 1)) * (x1 - x0)} y="196">{index === 0 ? `AUG ${tick}` : tick}</text>)}
    </g>
  </svg>;
}

function monthLabel(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

function monthShortLabel(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

function planTiming(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const start = new Date(Date.UTC(year, monthNumber - 1, 1));
  const end = new Date(Date.UTC(year, monthNumber, 1));
  const daysInMonth = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
  const today = new Date();
  const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const day = todayUtc < start ? 1 : todayUtc >= end ? daysInMonth : todayUtc.getUTCDate();
  return { daysInMonth, day };
}

export default function SalesPlanningPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [fgInventoryByGrade, setFgInventoryByGrade] = useState<Record<string, number>>({});
  const [selected, setSelected] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("grade");
  const [paceRange, setPaceRange] = useState<"This month" | "Rolling 90d">("This month");
  const [controlsOpen, setControlsOpen] = useState(false);
  const [bomSelectionByGrade, setBomSelectionByGrade] = useState<Record<string, string>>({});
  const [pendingBomSelection, setPendingBomSelection] = useState<PendingBomSelection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const active = plans.find((plan) => plan.id === selected) || plans[0];

  function applyData(data: SalesPlanningData) {
    setPlans(data.plans);
    setGrades(data.grades);
    setFgInventoryByGrade(data.fgInventoryByGrade);
    setSelected((current) => current || data.plans[0]?.id || "");
  }

  async function load() {
    setLoading(true);
    setError("");
    try {
      applyData(await fetchSalesPlanningData());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load sales planning data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetchSalesPlanningData()
      .then((data) => {
        if (!cancelled) applyData(data);
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Unable to load sales planning data");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const report = useMemo<SalesPlanningReport>(() => {
    const lines = active?.lines || [];
    const remainingFg = new Map(
      Object.entries(fgInventoryByGrade).map(([gradeCode, quantityKg]) => [gradeCode, quantityKg / 1000]),
    );
    const allocationByLine = new Map<string, number>();

    for (const line of [...lines].sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate))) {
      const available = remainingFg.get(line.grade.code) || 0;
      const allocated = Math.min(available, line.quantityTon);
      allocationByLine.set(line.id, allocated);
      remainingFg.set(line.grade.code, available - allocated);
    }

    const gradeMap = new Map<string, {
      code: string;
      name: string;
      salespeople: Set<string>;
      targetTon: number;
      achievedTon: number;
      fgInventoryTon: number;
      balanceTon: number;
      firstDelivery: string;
      lastDelivery: string;
    }>();
    const personMap = new Map<string, {
      salesperson: string;
      grades: Set<string>;
      targetTon: number;
      achievedTon: number;
      fgAllocatedTon: number;
      balanceTon: number;
      firstDelivery: string;
    }>();

    for (const line of lines) {
      const fgAllocatedTon = allocationByLine.get(line.id) || 0;
      const gradeRow = gradeMap.get(line.grade.code) || {
        code: line.grade.code,
        name: line.grade.name,
        salespeople: new Set<string>(),
        targetTon: 0,
        achievedTon: 0,
        fgInventoryTon: (fgInventoryByGrade[line.grade.code] || 0) / 1000,
        balanceTon: 0,
        firstDelivery: line.deliveryDate,
        lastDelivery: line.deliveryDate,
      };
      gradeRow.salespeople.add(line.salesperson);
      gradeRow.targetTon += line.quantityTon;
      gradeRow.achievedTon += line.actualTon;
      gradeRow.balanceTon += line.quantityTon - fgAllocatedTon;
      if (line.deliveryDate < gradeRow.firstDelivery) gradeRow.firstDelivery = line.deliveryDate;
      if (line.deliveryDate > gradeRow.lastDelivery) gradeRow.lastDelivery = line.deliveryDate;
      gradeMap.set(line.grade.code, gradeRow);

      const personRow = personMap.get(line.salesperson) || {
        salesperson: line.salesperson,
        grades: new Set<string>(),
        targetTon: 0,
        achievedTon: 0,
        fgAllocatedTon: 0,
        balanceTon: 0,
        firstDelivery: line.deliveryDate,
      };
      personRow.grades.add(line.grade.code);
      personRow.targetTon += line.quantityTon;
      personRow.achievedTon += line.actualTon;
      personRow.fgAllocatedTon += fgAllocatedTon;
      personRow.balanceTon += line.quantityTon - fgAllocatedTon;
      if (line.deliveryDate < personRow.firstDelivery) personRow.firstDelivery = line.deliveryDate;
      personMap.set(line.salesperson, personRow);
    }

    const gradeRows = [...gradeMap.values()].sort((a, b) => a.code.localeCompare(b.code));
    const personRows = [...personMap.values()].sort((a, b) => a.salesperson.localeCompare(b.salesperson));
    const targetTon = gradeRows.reduce((sum, row) => sum + row.targetTon, 0);
    const balanceTon = gradeRows.reduce((sum, row) => sum + row.balanceTon, 0);
    const achievedTon = gradeRows.reduce((sum, row) => sum + row.achievedTon, 0);

    return {
      allocationByLine,
      gradeRows,
      personRows,
      targetTon,
      fgAppliedTon: targetTon - balanceTon,
      balanceTon,
      achievedTon,
    };
  }, [active, fgInventoryByGrade]);

  const timing = active ? planTiming(active.month) : { day: 1, daysInMonth: 31 };
  const attentionRows = useMemo(
    () => report.gradeRows
      .filter((row) => row.achievedTon <= 0 && row.balanceTon > 0)
      .sort((a, b) => b.balanceTon - a.balanceTon)
      .slice(0, 3),
    [report.gradeRows],
  );
  const attentionTotal = attentionRows.reduce((sum, row) => sum + row.balanceTon, 0);
  const requiredByDay = report.balanceTon * (timing.day / Math.max(timing.daysInMonth, 1));
  const behindPace = report.achievedTon - requiredByDay;
  const monthPlans = useMemo(
    () => [...plans].sort((a, b) => b.month.localeCompare(a.month)).slice(0, 3),
    [plans],
  );

  async function act(payload: object) {
    setError("");
    const response = await fetch("/api/sales-plans", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json() as any;
    if (!response.ok) {
      setError(data.error || "Operation failed");
      return false;
    }
    await load();
    return true;
  }

  async function createPlan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const created = await act({ action: "createPlan", month: form.get("month"), name: form.get("name") });
    if (created) event.currentTarget.reset();
  }

  async function addLine(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!active) return;
    const form = new FormData(event.currentTarget);
    const added = await act({
      action: "addLine",
      salesPlanId: active.id,
      salesperson: form.get("salesperson"),
      gradeId: form.get("gradeId"),
      quantityTon: form.get("quantityTon"),
      deliveryDate: form.get("deliveryDate"),
      customerRegion: form.get("customerRegion"),
      customerName: form.get("customerName"),
      notes: form.get("notes"),
    });
    if (added) event.currentTarget.reset();
  }

  return (
    <div className="space-y-5">
      {error && <div className="rounded-xl bg-[#FBEAE9] p-4 text-sm font-semibold text-[#C33D3A]" role="alert">{error}</div>}

      {active ? <>
        <PageHeader
          title={`${monthLabel(active.month)} master plan`}
          description="Finished-goods stock is applied once per grade, so shared inventory is never counted twice."
          actions={<>
            <button type="button" onClick={() => act({ action: active.status === "DRAFT" ? "freeze" : "reopen", salesPlanId: active.id })} className="btn-secondary">
              {active.status === "DRAFT" ? "Freeze plan" : "Reopen draft"}
            </button>
            <button type="button" onClick={() => setControlsOpen(true)} className="btn-primary">New plan</button>
          </>}
        />
        <div className="grid min-w-0 gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <section className="min-w-0">
          <div className="flex flex-wrap items-start gap-x-10 gap-y-3 px-1 pb-[22px]">
            <div>
              <div className="text-[0.64rem] font-semibold uppercase tracking-[0.15em] text-[#A3A9B3]">Production target</div>
              <div className="mt-1 text-[1.72rem] font-medium leading-[1.1] tracking-[-0.025em] tabular-nums">{formatTon(report.balanceTon)}</div>
            </div>
            <div>
              <div className="text-[0.64rem] font-semibold uppercase tracking-[0.15em] text-[#A3A9B3]">Plan status</div>
              <div className="mt-2 flex items-center gap-2 text-[0.92rem] font-medium">
                <span className="h-2 w-2 rounded-full bg-[#E9A02F] shadow-[0_0_0_4px_#FBF0DC]" />
                {active.status === "DRAFT" ? "Open draft" : active.status.toLowerCase()}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <section className="rounded-xl border border-[var(--line)] bg-white p-[22px_24px]" aria-labelledby="plan-math-heading">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 id="plan-math-heading"><InfoPill label="Plan Math" /></h2>
                <MetricTabs
                  options={monthPlans.map((plan) => monthShortLabel(plan.month))}
                  active={monthShortLabel(active.month)}
                  onChange={(value) => {
                    const plan = monthPlans.find((candidate) => monthShortLabel(candidate.month) === value);
                    if (plan) setSelected(plan.id);
                  }}
                />
              </div>

              <div className="mb-[22px] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-x-2">
                <div>
                  <div className="text-[1.22rem] font-medium leading-[1.1] tracking-[-0.02em] tabular-nums">{formatTon(report.targetTon)}</div>
                  <div className="mt-1 text-[0.63rem] font-semibold uppercase tracking-[0.13em] text-[#A3A9B3]">Committed</div>
                </div>
                <div className="pt-0.5 text-base text-[#A3A9B3]">−</div>
                <div>
                  <div className="text-[1.22rem] font-medium leading-[1.1] tracking-[-0.02em] text-[#C98518] tabular-nums">{formatTon(report.fgAppliedTon)}</div>
                  <div className="mt-1 text-[0.63rem] font-semibold uppercase tracking-[0.13em] text-[#A3A9B3]">From stock</div>
                </div>
                <div className="pt-0.5 text-base text-[#A3A9B3]">=</div>
                <div>
                  <div className="text-[1.22rem] font-medium leading-[1.1] tracking-[-0.02em] text-[#2E9E8B] tabular-nums">{formatTon(report.balanceTon)}</div>
                  <div className="mt-1 text-[0.63rem] font-semibold uppercase tracking-[0.13em] text-[#A3A9B3]">To produce</div>
                </div>
              </div>

              <FlowBar committed={report.targetTon} produced={report.achievedTon} stock={report.fgAppliedTon} />
              <div className="mt-[15px] flex flex-wrap gap-x-[18px] gap-y-2 text-[0.78rem] text-[#666D78]">
                <span className="inline-flex items-center gap-[7px]"><i className="h-2 w-2 rounded-full bg-[#2E9E8B]" />Produced <b className="text-[#212429]">{formatTon(report.achievedTon)}</b></span>
                <span className="inline-flex items-center gap-[7px]"><i className="h-2 w-2 rounded-full bg-[#E2E3E0]" />Remaining <b className="text-[#212429]">{formatTon(Math.max(report.targetTon - report.achievedTon - report.fgAppliedTon, 0))}</b></span>
                <span className="inline-flex items-center gap-[7px]"><i className="h-2 w-2 rounded-full bg-[#E9A02F]" />Stock <b className="text-[#212429]">{formatTon(report.fgAppliedTon)}</b></span>
              </div>
            </section>

            <section className="rounded-xl border border-[var(--line)] bg-white p-[22px_24px]" aria-labelledby="needs-attention-heading">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 id="needs-attention-heading"><InfoPill label="Needs Attention" /></h2>
                <MetricTabs options={["Not started"]} active="Not started" />
              </div>
              {attentionRows.length ? attentionRows.map((row) => <div key={row.code} className="flex items-center justify-between gap-4 border-t py-3" style={{ borderColor: HAIRLINE }}>
                <div className="min-w-0">
                  <div className="truncate text-[0.87rem] font-medium">{row.code} · {row.name}</div>
                  <div className="mt-0.5 text-[0.74rem] text-[#A3A9B3]">{[...row.salespeople].join(", ")}</div>
                </div>
                <div className="shrink-0 text-[0.87rem] font-semibold text-[#EE6461] tabular-nums">{formatTon(row.balanceTon)}</div>
              </div>) : <div className="border-t py-4 text-sm text-[#666D78]" style={{ borderColor: HAIRLINE }}>All planned grades have a production entry.</div>}
              <div className="mt-4 border-t pt-4 text-[0.79rem] leading-[1.55] text-[#666D78]" style={{ borderColor: HAIRLINE }}>
                <b className="text-[#212429]">{formatTon(attentionTotal)}</b> across <b className="text-[#212429]">{attentionRows.length} grades</b> has no production entry yet, with <b className="text-[#212429]">{Math.max(timing.daysInMonth - timing.day, 0)} days</b> left in the plan month.
              </div>
            </section>
          </div>
        </section>

        <section className="min-w-0">
          <section className="mb-5 rounded-xl border border-[var(--line)] bg-white p-[22px_24px]" aria-labelledby="pace-heading">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="pace-heading"><InfoPill label="Pace" /></h2>
              <MetricTabs options={["This month", "Rolling 90d"]} active={paceRange} onChange={(value) => setPaceRange(value as "This month" | "Rolling 90d")} />
            </div>
            <div className="mb-1 flex flex-wrap gap-x-9 gap-y-3">
              <div><div className="text-[0.62rem] font-semibold uppercase tracking-[0.15em] text-[#A3A9B3]">Produced to date</div><div className="mt-1 text-[1.12rem] font-medium tracking-[-0.02em] tabular-nums">{formatTon(report.achievedTon)}</div></div>
              <div><div className="text-[0.62rem] font-semibold uppercase tracking-[0.15em] text-[#A3A9B3]">Required by day {timing.day}</div><div className="mt-1 text-[1.12rem] font-medium tracking-[-0.02em] tabular-nums">{formatTon(requiredByDay)}</div></div>
              <div><div className="text-[0.62rem] font-semibold uppercase tracking-[0.15em] text-[#A3A9B3]">Behind pace</div><div className={behindPace < 0 ? "mt-1 text-[1.12rem] font-medium tracking-[-0.02em] text-[#EE6461] tabular-nums" : "mt-1 text-[1.12rem] font-medium tracking-[-0.02em] text-[#2E9E8B] tabular-nums"}>{behindPace < 0 ? "−" : "+"}{Math.abs(behindPace).toFixed(1)} T</div></div>
            </div>
            <div className="mt-1">
              <PaceChart target={report.balanceTon} actual={report.achievedTon} day={timing.day} daysInMonth={timing.daysInMonth} />
            </div>
          </section>

          <section className="rounded-xl border border-[var(--line)] bg-white p-[22px_24px]" aria-labelledby="grades-heading">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="grades-heading"><InfoPill label="Grades" /></h2>
              <MetricTabs options={["Grade wise", "Person wise"]} active={viewMode === "grade" ? "Grade wise" : "Person wise"} onChange={(value) => setViewMode(value === "Grade wise" ? "grade" : "person")} />
            </div>
            <div className="overflow-x-auto">
              {viewMode === "grade" ? <table className="w-full min-w-[650px] border-collapse text-left">
                <thead><tr>{["Grade", "Target & progress", "Target", "Stock", "To produce", "BOM"].map((heading) => <th key={heading} className={heading === "Grade" || heading === "Target & progress" ? "px-0 pb-3 text-left text-[0.64rem] font-semibold uppercase tracking-[0.13em] text-[#A3A9B3]" : "pb-3 pl-[18px] text-right text-[0.64rem] font-semibold uppercase tracking-[0.13em] text-[#A3A9B3]"}>{heading}</th>)}</tr></thead>
                <tbody>
                  {loading ? <tr><td colSpan={6} className="py-5 text-center text-sm text-[#666D78]">Loading…</td></tr> : report.gradeRows.length ? report.gradeRows.map((row) => {
                    const stock = Math.max(0, row.targetTon - row.balanceTon);
                    return <tr key={row.code} className="group">
                      <td className="border-t py-[15px] pr-3 align-top" style={{ borderColor: HAIRLINE }}><div className="flex items-baseline gap-2 font-semibold"><span className="rounded-[5px] bg-[#F4F4F2] px-1.5 py-0.5 text-[0.73rem] font-semibold text-[#666D78]">{row.code}</span>{row.name}</div><div className="mt-1 text-[0.74rem] font-normal text-[#A3A9B3]">{[...row.salespeople].join(", ")}</div></td>
                      <td className="border-t py-[15px] pr-5 align-middle" style={{ borderColor: HAIRLINE }}><GradeBar target={row.targetTon} achieved={row.achievedTon} stock={stock} /></td>
                      <td className="border-t py-[15px] pl-[18px] text-right text-[0.88rem] font-medium tabular-nums" style={{ borderColor: HAIRLINE }}>{formatTon(row.targetTon)}</td>
                      <td className={stock ? "border-t py-[15px] pl-[18px] text-right text-[0.88rem] font-medium text-[#C98518] tabular-nums" : "border-t py-[15px] pl-[18px] text-right text-[0.88rem] font-medium text-[#A3A9B3] tabular-nums"} style={{ borderColor: HAIRLINE }}>{stock ? formatTon(stock) : "—"}</td>
                      <td className="border-t py-[15px] pl-[18px] text-right text-[0.88rem] font-medium tabular-nums" style={{ borderColor: HAIRLINE }}>{formatTon(row.balanceTon)}</td>
                      <td className="border-t py-[15px] pl-[18px] text-right" style={{ borderColor: HAIRLINE }}>
                        <label className="sr-only" htmlFor={`bom-${row.code}`}>BOM version for {row.code} {row.name}</label>
                        <select
                          id={`bom-${row.code}`}
                          value={bomSelectionByGrade[row.code] || bomOptionsForGrade(row.code)[0].id}
                          onChange={(event) => setPendingBomSelection({
                            gradeCode: row.code,
                            recipeId: event.target.value,
                            targetTon: row.targetTon,
                          })}
                          className="min-h-8 max-w-[9.5rem] rounded-full border border-[#E2E3E0] bg-white px-3 py-1.5 text-[0.72rem] font-medium text-[#212429] outline-none transition-[border-color,box-shadow] hover:border-[#A3A9B3] focus:border-[#2E9E8B] focus:shadow-[0_0_0_3px_#EAF4F1]"
                        >
                          {bomOptionsForGrade(row.code).map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                        </select>
                      </td>
                    </tr>;
                  }) : <tr><td colSpan={6} className="py-7 text-center text-sm text-[#666D78]">No commitments yet.</td></tr>}
                </tbody>
                {!!report.gradeRows.length && <tfoot><tr><td className="border-t-[1.5px] border-[#212429] pt-4 text-[0.64rem] font-semibold uppercase tracking-[0.13em] text-[#666D78]">Plan total</td><td className="border-t-[1.5px] border-[#212429] pt-4" /><td className="border-t-[1.5px] border-[#212429] pt-4 pl-[18px] text-right font-semibold tabular-nums">{formatTon(report.targetTon)}</td><td className="border-t-[1.5px] border-[#212429] pt-4 pl-[18px] text-right font-semibold text-[#C98518] tabular-nums">{formatTon(report.fgAppliedTon)}</td><td className="border-t-[1.5px] border-[#212429] pt-4 pl-[18px] text-right font-semibold tabular-nums">{formatTon(report.balanceTon)}</td><td className="border-t-[1.5px] border-[#212429] pt-4 pl-[18px] text-right text-[0.72rem] font-medium text-[#A3A9B3]">Per grade</td></tr></tfoot>}
              </table> : <table className="w-full min-w-[650px] border-collapse text-left">
                <thead><tr>{["Salesperson", "Grades", "Sales Target", "FG Allocated", "Balance to Produce", "Target Achieved"].map((heading) => <th key={heading} className="pb-3 pl-[18px] text-right text-[0.64rem] font-semibold uppercase tracking-[0.13em] text-[#A3A9B3] first:pl-0 first:text-left">{heading}</th>)}</tr></thead>
                <tbody>
                  {report.personRows.length ? report.personRows.map((row) => <tr key={row.salesperson}><td className="border-t py-[15px] pr-3 font-semibold" style={{ borderColor: HAIRLINE }}>{row.salesperson}</td><td className="border-t py-[15px] pl-[18px] text-right text-sm" style={{ borderColor: HAIRLINE }}>{[...row.grades].sort().join(", ")}</td><td className="border-t py-[15px] pl-[18px] text-right tabular-nums" style={{ borderColor: HAIRLINE }}>{formatTon(row.targetTon)}</td><td className="border-t py-[15px] pl-[18px] text-right tabular-nums" style={{ borderColor: HAIRLINE }}>{formatTon(row.fgAllocatedTon)}</td><td className="border-t py-[15px] pl-[18px] text-right font-semibold text-[#2E9E8B] tabular-nums" style={{ borderColor: HAIRLINE }}>{formatTon(row.balanceTon)}</td><td className="border-t py-[15px] pl-[18px] text-right tabular-nums" style={{ borderColor: HAIRLINE }}>{percent(row.achievedTon, row.targetTon).toFixed(0)}%</td></tr>) : <tr><td colSpan={6} className="py-7 text-center text-sm text-[#666D78]">No commitments yet.</td></tr>}
                </tbody>
              </table>}
            </div>
            <div className="flex flex-wrap justify-between gap-2 pt-[18px] text-[0.75rem] text-[#A3A9B3]">
              <span>Bars share one scale — the longest is {report.gradeRows[0]?.code || "the first grade"} at {formatTon(report.gradeRows[0]?.targetTon || 0)}</span>
              <span>{active.lines.length} commitments · {report.gradeRows.length} grades · sorted by target</span>
            </div>
          </section>
        </section>
      </div></> : <div>
        <PageHeader title="Sales planning" description="Build monthly commitments and carry one approved demand picture into materials and production." />
        <div className="rounded-xl border border-[var(--line)] bg-white p-8 text-sm text-[var(--ink-muted)]" role="status">{loading ? "Loading sales plans…" : "No sales plan available yet."}</div>
      </div>}

      {controlsOpen && <div className="space-y-5">
        <div className="flex items-center justify-between rounded-2xl bg-[#F6F6F4] px-5 py-4">
          <div><div className="text-sm font-semibold text-[#212429]">Planning controls</div><div className="mt-1 text-xs text-[#666D78]">Create plans and edit commitments without crowding the report.</div></div>
          <button type="button" onClick={() => setControlsOpen(false)} className="rounded-full border bg-white px-4 py-2 text-xs font-semibold text-[#666D78]" style={{ borderColor: HAIRLINE }}>Hide controls</button>
        </div>

        <section className="card p-5">
          <h2 className="font-bold">Create Monthly Plan</h2>
          <form onSubmit={createPlan} className="mt-4 space-y-3">
            <div><label className="label" htmlFor="sales-plan-month">Plan month</label><input id="sales-plan-month" className="input" name="month" type="month" required /></div>
            <div><label className="label" htmlFor="sales-plan-name">Plan name</label><input id="sales-plan-name" className="input" name="name" placeholder="September 2026 Master Sales Plan" required /></div>
            <button className="btn-primary w-full"><Plus size={15} className="mr-2 inline" />Create Draft</button>
          </form>
          <div className="mt-6 border-t border-slate-200 pt-5">
            <label className="label" htmlFor="open-sales-plan">Open plan</label>
            <select id="open-sales-plan" className="input" value={active?.id || ""} onChange={(event) => setSelected(event.target.value)}>
              {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.month} · {plan.name}</option>)}
            </select>
          </div>
        </section>

        {active && <section className="card overflow-hidden">
          <div className="border-b border-slate-200 p-5"><h2 className="font-bold">Commitment Details</h2><p className="text-xs text-slate-500">FG is allocated by earliest delivery date within each grade, so it is never counted twice.</p></div>
          <div className="table-wrap"><table className="erp-table">
            <thead><tr><th>Salesperson</th><th>Grade</th><th>Target</th><th>FG Allocated</th><th>Balance</th><th>Target Achieved</th><th>Delivery</th><th>Region / Customer</th><th>Notes</th><th /></tr></thead>
            <tbody>{active.lines.map((line) => {
              const fgAllocatedTon = report.allocationByLine.get(line.id) || 0;
              return <tr key={line.id}>
                <td><b>{line.salesperson}</b></td><td><b>{line.grade.code}</b><div className="text-xs text-slate-500">{line.grade.name}</div></td><td>{formatTon(line.quantityTon)}</td><td>{formatTon(fgAllocatedTon)}</td><td><b className="text-blue-700">{formatTon(line.quantityTon - fgAllocatedTon)}</b></td><td>{formatTon(line.actualTon)}<div className="text-xs text-slate-500">{percent(line.actualTon, line.quantityTon).toFixed(0)}%</div></td><td>{dateOnly(line.deliveryDate)}</td><td>{line.customerRegion || "—"}<div className="text-xs text-slate-500">{line.customerName || ""}</div></td><td>{line.notes || "—"}</td><td>{active.status === "DRAFT" && <button title="Delete" type="button" onClick={() => act({ action: "deleteLine", lineId: line.id })} className="rounded-lg p-2 text-red-600 hover:bg-red-50"><X size={15} /></button>}</td>
              </tr>;
            })}</tbody>
          </table></div>
        </section>}

        {active?.status === "DRAFT" && <section className="card p-5">
          <div className="mb-4"><h2 className="font-bold">Add Sales Commitment</h2><p className="text-xs text-slate-500">Each line rolls into both pivot views and downstream MRP.</p></div>
          <form onSubmit={addLine} className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div><label className="label" htmlFor="commitment-salesperson">Salesperson</label><input id="commitment-salesperson" className="input" name="salesperson" required /></div>
            <div><label className="label" htmlFor="commitment-grade">Grade</label><select id="commitment-grade" className="input" name="gradeId" required>{grades.map((grade) => <option key={grade.id} value={grade.id}>{grade.code} · {grade.name}</option>)}</select></div>
            <div><label className="label" htmlFor="commitment-quantity">Quantity (Ton)</label><input id="commitment-quantity" className="input" name="quantityTon" type="number" step="0.01" min="0.01" required /></div>
            <div><label className="label" htmlFor="commitment-delivery-date">Delivery date</label><input id="commitment-delivery-date" className="input" name="deliveryDate" type="date" required /></div>
            <div><label className="label" htmlFor="commitment-region">Region</label><input id="commitment-region" className="input" name="customerRegion" /></div><div><label className="label" htmlFor="commitment-customer">Customer</label><input id="commitment-customer" className="input" name="customerName" /></div>
            <div className="md:col-span-2"><label className="label" htmlFor="commitment-notes">Notes</label><input id="commitment-notes" className="input" name="notes" /></div>
            <div className="xl:col-span-4"><button className="btn-primary"><CalendarRange size={15} className="mr-2 inline" />Add Commitment</button></div>
          </form>
        </section>}
      </div>}

      {pendingBomSelection && <BomImpactDialog
        selection={pendingBomSelection}
        onCancel={() => setPendingBomSelection(null)}
        onConfirm={() => {
          setBomSelectionByGrade((current) => ({
            ...current,
            [pendingBomSelection.gradeCode]: pendingBomSelection.recipeId,
          }));
          setPendingBomSelection(null);
        }}
      />}
    </div>
  );

}
