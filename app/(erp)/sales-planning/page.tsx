"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, CalendarRange, X } from "@/components/icons";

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
const CARD_SHADOW = "0 1px 2px rgba(24,28,34,.04), 0 8px 24px rgba(24,28,34,.05)";

function formatTon(value: number) {
  return `${value.toFixed(1)} T`;
}

function InfoPill({ label }: { label: string }) {
  return <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-[7px] text-[0.79rem] font-semibold" style={{ borderColor: HAIRLINE }}>
    {label}
    <span className="grid h-[15px] w-[15px] place-items-center rounded-full border text-[0.56rem] font-semibold text-[#A3A9B3]" style={{ borderColor: "#A3A9B3" }}>i</span>
  </span>;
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

      {active ? <div className="grid min-w-0 gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <section className="min-w-0 rounded-[26px] bg-[#F6F6F4] p-[18px] sm:p-[26px]">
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
            <section className="rounded-[20px] bg-white p-[22px_24px]" style={{ boxShadow: CARD_SHADOW }} aria-labelledby="plan-math-heading">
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

            <section className="rounded-[20px] bg-white p-[22px_24px]" style={{ boxShadow: CARD_SHADOW }} aria-labelledby="needs-attention-heading">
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

        <section className="min-w-0 rounded-[26px] bg-[#F6F6F4] p-[18px] sm:p-[26px]">
          <div className="flex flex-col gap-4 px-1 pb-[22px] sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-[1.32rem] font-semibold tracking-[-0.02em]">{monthLabel(active.month)} Master Plan</h1>
              <p className="mt-1 max-w-[44ch] text-[0.79rem] leading-[1.5] text-[#666D78]">Finished-goods stock is applied once per grade, so a grade sold by two people is never counted twice.</p>
            </div>
            <div className="flex shrink-0 gap-2.5">
              <button type="button" onClick={() => act({ action: active.status === "DRAFT" ? "freeze" : "reopen", salesPlanId: active.id })} className="rounded-full border bg-white px-[18px] py-[9px] text-[0.81rem] font-semibold transition-[border-color,background-color,transform] duration-150 hover:border-[#A3A9B3] active:scale-[0.96]" style={{ borderColor: HAIRLINE }}>
                {active.status === "DRAFT" ? "Freeze plan" : "Reopen draft"}
              </button>
              <button type="button" onClick={() => setControlsOpen(true)} className="rounded-full border border-[#2E3238] bg-[#2E3238] px-[18px] py-[9px] text-[0.81rem] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#1B1E22] active:scale-[0.96]">
                New plan
              </button>
            </div>
          </div>

          <section className="mb-4 rounded-[20px] bg-white p-[22px_24px]" style={{ boxShadow: CARD_SHADOW }} aria-labelledby="pace-heading">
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

          <section className="rounded-[20px] bg-white p-[22px_24px]" style={{ boxShadow: CARD_SHADOW }} aria-labelledby="grades-heading">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="grades-heading"><InfoPill label="Grades" /></h2>
              <MetricTabs options={["Grade wise", "Person wise"]} active={viewMode === "grade" ? "Grade wise" : "Person wise"} onChange={(value) => setViewMode(value === "Grade wise" ? "grade" : "person")} />
            </div>
            <div className="overflow-x-auto">
              {viewMode === "grade" ? <table className="w-full min-w-[650px] border-collapse text-left">
                <thead><tr>{["Grade", "Target & progress", "Target", "Stock", "To produce", "Achieved"].map((heading) => <th key={heading} className={heading === "Grade" || heading === "Target & progress" ? "px-0 pb-3 text-left text-[0.64rem] font-semibold uppercase tracking-[0.13em] text-[#A3A9B3]" : "pb-3 pl-[18px] text-right text-[0.64rem] font-semibold uppercase tracking-[0.13em] text-[#A3A9B3]"}>{heading}</th>)}</tr></thead>
                <tbody>
                  {loading ? <tr><td colSpan={6} className="py-5 text-center text-sm text-[#666D78]">Loading…</td></tr> : report.gradeRows.length ? report.gradeRows.map((row) => {
                    const stock = Math.max(0, row.targetTon - row.balanceTon);
                    return <tr key={row.code} className="group">
                      <td className="border-t py-[15px] pr-3 align-top" style={{ borderColor: HAIRLINE }}><div className="flex items-baseline gap-2 font-semibold"><span className="rounded-[5px] bg-[#F4F4F2] px-1.5 py-0.5 text-[0.73rem] font-semibold text-[#666D78]">{row.code}</span>{row.name}</div><div className="mt-1 text-[0.74rem] font-normal text-[#A3A9B3]">{[...row.salespeople].join(", ")}</div></td>
                      <td className="border-t py-[15px] pr-5 align-middle" style={{ borderColor: HAIRLINE }}><GradeBar target={row.targetTon} achieved={row.achievedTon} stock={stock} /></td>
                      <td className="border-t py-[15px] pl-[18px] text-right text-[0.88rem] font-medium tabular-nums" style={{ borderColor: HAIRLINE }}>{formatTon(row.targetTon)}</td>
                      <td className={stock ? "border-t py-[15px] pl-[18px] text-right text-[0.88rem] font-medium text-[#C98518] tabular-nums" : "border-t py-[15px] pl-[18px] text-right text-[0.88rem] font-medium text-[#A3A9B3] tabular-nums"} style={{ borderColor: HAIRLINE }}>{stock ? formatTon(stock) : "—"}</td>
                      <td className="border-t py-[15px] pl-[18px] text-right text-[0.88rem] font-medium tabular-nums" style={{ borderColor: HAIRLINE }}>{formatTon(row.balanceTon)}</td>
                      <td className={row.achievedTon > 0 ? "border-t py-[15px] pl-[18px] text-right text-[0.88rem] font-semibold tabular-nums" : "border-t py-[15px] pl-[18px] text-right text-[0.88rem] font-normal text-[#A3A9B3] tabular-nums"} style={{ borderColor: HAIRLINE }}>{percent(row.achievedTon, row.targetTon).toFixed(0)}%</td>
                    </tr>;
                  }) : <tr><td colSpan={6} className="py-7 text-center text-sm text-[#666D78]">No commitments yet.</td></tr>}
                </tbody>
                {!!report.gradeRows.length && <tfoot><tr><td className="border-t-[1.5px] border-[#212429] pt-4 text-[0.64rem] font-semibold uppercase tracking-[0.13em] text-[#666D78]">Plan total</td><td className="border-t-[1.5px] border-[#212429] pt-4" /><td className="border-t-[1.5px] border-[#212429] pt-4 pl-[18px] text-right font-semibold tabular-nums">{formatTon(report.targetTon)}</td><td className="border-t-[1.5px] border-[#212429] pt-4 pl-[18px] text-right font-semibold text-[#C98518] tabular-nums">{formatTon(report.fgAppliedTon)}</td><td className="border-t-[1.5px] border-[#212429] pt-4 pl-[18px] text-right font-semibold tabular-nums">{formatTon(report.balanceTon)}</td><td className="border-t-[1.5px] border-[#212429] pt-4 pl-[18px] text-right font-semibold tabular-nums">{percent(report.achievedTon, report.targetTon).toFixed(0)}%</td></tr></tfoot>}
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
      </div> : <div className="rounded-[26px] bg-[#F6F6F4] p-8 text-sm text-[#666D78]">{loading ? "Loading sales plans…" : "No sales plan available yet."}</div>}

      {controlsOpen && <div className="space-y-5">
        <div className="flex items-center justify-between rounded-2xl bg-[#F6F6F4] px-5 py-4">
          <div><div className="text-sm font-semibold text-[#212429]">Planning controls</div><div className="mt-1 text-xs text-[#666D78]">Create plans and edit commitments without crowding the report.</div></div>
          <button type="button" onClick={() => setControlsOpen(false)} className="rounded-full border bg-white px-4 py-2 text-xs font-semibold text-[#666D78]" style={{ borderColor: HAIRLINE }}>Hide controls</button>
        </div>

        <section className="card p-5">
          <h2 className="font-bold">Create Monthly Plan</h2>
          <form onSubmit={createPlan} className="mt-4 space-y-3">
            <div><label className="label">Plan month</label><input className="input" name="month" type="month" required /></div>
            <div><label className="label">Plan name</label><input className="input" name="name" placeholder="September 2026 Master Sales Plan" required /></div>
            <button className="btn-primary w-full"><Plus size={15} className="mr-2 inline" />Create Draft</button>
          </form>
          <div className="mt-6 border-t border-slate-200 pt-5">
            <label className="label">Open plan</label>
            <select className="input" value={active?.id || ""} onChange={(event) => setSelected(event.target.value)}>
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
            <div><label className="label">Salesperson</label><input className="input" name="salesperson" required /></div>
            <div><label className="label">Grade</label><select className="input" name="gradeId" required>{grades.map((grade) => <option key={grade.id} value={grade.id}>{grade.code} · {grade.name}</option>)}</select></div>
            <div><label className="label">Quantity (Ton)</label><input className="input" name="quantityTon" type="number" step="0.01" min="0.01" required /></div>
            <div><label className="label">Delivery date</label><input className="input" name="deliveryDate" type="date" required /></div>
            <div><label className="label">Region</label><input className="input" name="customerRegion" /></div><div><label className="label">Customer</label><input className="input" name="customerName" /></div>
            <div className="md:col-span-2"><label className="label">Notes</label><input className="input" name="notes" /></div>
            <div className="xl:col-span-4"><button className="btn-primary"><CalendarRange size={15} className="mr-2 inline" />Add Commitment</button></div>
          </form>
        </section>}
      </div>}
      <iframe
        title="Add Sales Commitment"
        src="/sales-commitment.html"
        className="mt-6 block h-[780px] min-h-[780px] w-full border-0"
      />
    </div>
  );

}
