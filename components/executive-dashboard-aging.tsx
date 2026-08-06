"use client";

import { useMemo, useState } from "react";

import {
  FINANCIAL_AGE_BANDS,
  INVENTORY_AGE_BANDS,
  summarizeAgingBands,
  type AgingBand,
} from "@/lib/dashboard-aging";
import { formatCurrency, formatNumber } from "@/lib/format";

export type InventoryAgingRow = {
  id: string;
  itemType: "RAW_MATERIAL" | "FINISHED_GOODS";
  itemName: string;
  code: string;
  lot: string;
  quantityKg: number;
  value: number;
  ageDays: number;
  location: string;
  supplier: string;
  status: "Assigned" | "Unassigned";
};

export type FinancialAgingRow = {
  id: string;
  party: string;
  partyCode: string;
  document: string;
  detail: string;
  date: string;
  dueDate: string;
  outstanding: number;
  ageDays: number;
  status: string;
};

const inventoryTones = [
  { wash: "#f1f8f5", hue: "#2e9e8b", text: "#1f7a6a" },
  { wash: "#fdf8e9", hue: "#d4a72c", text: "#9c7a17" },
  { wash: "#fdf4e6", hue: "#e9a02f", text: "#b27716" },
  { wash: "#fcf0e5", hue: "#e07b39", text: "#b95f24" },
  { wash: "#fbede6", hue: "#dc6f35", text: "#b0521f" },
  { wash: "#fceeee", hue: "#ee6461", text: "#c33d3a" },
];

const financialTones = [
  { wash: "#f3f7f5", hue: "#7c8b86", text: "#5c7a72" },
  ...inventoryTones,
];

const HAIRLINE = "#ededeb";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function rowsMatchBand(row: { ageDays: number }, band: AgingBand) {
  return row.ageDays >= band.minAge && row.ageDays <= band.maxAge;
}

function BandButton({
  band,
  count,
  total,
  metric,
  countLabel,
  maximum,
  tone,
  selected,
  disabled,
  onClick,
}: {
  band: AgingBand;
  count: number;
  total: number;
  metric: "quantity" | "value" | "amount" | "invoices";
  countLabel: "lot" | "invoice" | "bill";
  maximum: number;
  tone: { wash: string; hue: string; text: string };
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const isQuantity = metric === "quantity";
  const isInvoices = metric === "invoices";
  const displayValue = isQuantity
    ? `${formatNumber(total / 1000, 1)} T`
    : isInvoices
      ? `${count}`
      : formatCurrency(total);
  const meterValue = maximum ? Math.max(4, (total / maximum) * 100) : 2;

  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      onClick={onClick}
      className={`relative flex min-h-[84px] flex-col rounded-lg border px-3 py-2.5 text-left transition-[background-color,border-color,box-shadow,transform] duration-150 ease-out active:scale-[0.96] disabled:active:scale-100 ${
        selected ? "border-[#212429] shadow-[0_0_0_2px_rgba(33,36,41,0.1)]" : "border-[#ededeb]"
      } ${disabled ? "cursor-default border-[#f1f1ee] bg-[#fcfcfa]" : "bg-white hover:border-[#a3a9b3]"} ${selected ? "" : disabled ? "" : ""}`}
      style={disabled ? undefined : { backgroundColor: tone.wash }}
    >
      <span className="flex items-start justify-between gap-1 text-xs font-semibold leading-[1.25] text-[var(--ink-muted)]">
        {band.label}
        {selected && <span className="grid h-3 w-3 place-items-center rounded-full bg-[#2e3238] text-[0.48rem] text-white">✓</span>}
      </span>
      <span className="mt-1.5 text-sm font-semibold leading-[1.15] tracking-[-0.02em]" style={{ color: disabled ? "var(--ink-muted)" : tone.text }}>
        {disabled ? isQuantity ? "0 T" : isInvoices ? "0" : "₹0" : displayValue}
      </span>
      <span className="text-xs leading-[1.4] text-[var(--ink-muted)]">
        {count ? `${count} ${countLabel}${count === 1 ? "" : "s"}` : "none"}
      </span>
      {!isInvoices && count > 0 && <span className="text-xs leading-[1.3] text-[var(--ink-muted)]">{((total / (maximum || 1)) * 100).toFixed(1)}%</span>}
      <span className="mt-auto h-[3px] overflow-hidden rounded-[2px] bg-[#f0f0ee]">
        <span className="block h-full rounded-[2px]" style={{ width: `${disabled ? 2 : meterValue}%`, backgroundColor: disabled ? "#e2e3e0" : tone.hue }} />
      </span>
    </button>
  );
}

function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  const tone = normalized.includes("unassigned") || normalized.includes("partial") || normalized.includes("overdue")
    ? "bg-[#fbefe4] text-[#b95f24]"
    : normalized.includes("disputed") || normalized.includes("cancel")
      ? "bg-[#fbeae9] text-[#c33d3a]"
      : normalized.includes("not due") || normalized.includes("open")
        ? "bg-[#f1f1ef] text-[#7b828b]"
        : "bg-[#eaf4f1] text-[#1f7a6a]";

  return <span className={`inline-flex items-center gap-1 rounded-full px-[7px] py-[2px] text-[0.56rem] font-semibold uppercase tracking-[0.03em] ${tone}`}><i className="h-1 w-1 rounded-full bg-current" />{status}</span>;
}

function humanizeStatus(status: string) {
  return {
    OPEN: "Open",
    PARTIALLY_PAID: "Part-paid",
    DISPUTED: "Disputed",
    CANCELLED: "Cancelled",
    CLOSED: "Closed",
  }[status] || status;
}

function InventoryAgingCard({ rows }: { rows: InventoryAgingRow[] }) {
  const [tab, setTab] = useState<"RAW_MATERIAL" | "FINISHED_GOODS">("RAW_MATERIAL");
  const [metric, setMetric] = useState<"quantity" | "value">("quantity");
  const [selected, setSelected] = useState<string | null>(null);

  const tabRows = useMemo(() => rows.filter((row) => row.itemType === tab), [rows, tab]);
  const summaries = useMemo(
    () => summarizeAgingBands(tabRows, INVENTORY_AGE_BANDS, (row) => metric === "quantity" ? row.quantityKg : row.value),
    [metric, tabRows],
  );
  const totalKg = tabRows.reduce((sum, row) => sum + row.quantityKg, 0);
  const totalValue = tabRows.reduce((sum, row) => sum + row.value, 0);
  const maximum = Math.max(0, ...summaries.map((summary) => summary.total));
  const selectedBand = INVENTORY_AGE_BANDS.find((band) => band.key === selected);
  const visibleRows = selectedBand ? tabRows.filter((row) => rowsMatchBand(row, selectedBand)) : tabRows;
  const visibleKg = visibleRows.reduce((sum, row) => sum + row.quantityKg, 0);
  const visibleValue = visibleRows.reduce((sum, row) => sum + row.value, 0);
  const suppliers = new Set(tabRows.map((row) => row.supplier).filter(Boolean)).size;

  return (
    <section className="flex flex-col overflow-hidden rounded-xl border border-[var(--line)] bg-white p-5" aria-labelledby="inventory-aging-heading">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <h2 id="inventory-aging-heading" className="text-base font-semibold tracking-[-0.02em]">Inventory ageing</h2>
        <div className="ml-auto shrink-0 text-right">
          <div className="text-[1.06rem] font-semibold tracking-[-0.025em]">{metric === "quantity" ? `${formatNumber(totalKg / 1000, 1)} T` : formatCurrency(totalValue)}</div>
          <div className="text-[0.82rem] font-semibold">{metric === "quantity" ? formatCurrency(totalValue) : `${formatNumber(totalKg / 1000, 1)} T`}</div>
          <div className="mt-px text-[0.65rem] text-[#a3a9b3]">· {tabRows.length} lot{tabRows.length === 1 ? "" : "s"}</div>
        </div>
      </div>
      <p className="mt-1 text-sm leading-6 text-[var(--ink-muted)]">Available {tab === "RAW_MATERIAL" ? "raw-material" : "finished-goods"} inventory grouped by the age of each active lot.</p>

      <div className="mt-[9px] flex gap-4 border-b border-[#ededeb]" style={{ borderColor: HAIRLINE }}>
        {(["RAW_MATERIAL", "FINISHED_GOODS"] as const).map((value) => (
          <button key={value} type="button" onClick={() => { setTab(value); setSelected(null); }} className={`border-b-2 px-0.5 pb-[7px] text-[0.75rem] font-semibold ${tab === value ? "border-[#212429] text-[#212429]" : "border-transparent text-[#a3a9b3]"}`}>
            {value === "RAW_MATERIAL" ? "Raw material" : "Finished goods"}
          </button>
        ))}
      </div>

      <div className="mt-2 flex min-h-[22px] items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-[5px] text-[0.65rem] text-[#a3a9b3]">
          <span>{tabRows.length} active lots · {suppliers} suppliers</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-[0.63rem] font-semibold text-[#a3a9b3]">
          View by
          <span className="flex gap-0.5 rounded-full border border-[#ededeb] bg-[#f6f6f4] p-0.5" style={{ borderColor: HAIRLINE }}>
            {(["quantity", "value"] as const).map((value) => <button key={value} type="button" onClick={() => setMetric(value)} className={`rounded-full px-2.5 py-[3px] text-[0.63rem] font-semibold ${metric === value ? "bg-[#2e3238] text-white" : "text-[#a3a9b3]"}`}>{value === "quantity" ? "Quantity" : "Value"}</button>)}
          </span>
        </div>
      </div>

      <div className="mt-2">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {summaries.map((summary, index) => (
            <BandButton
              key={summary.key}
              band={summary}
              count={summary.count}
              total={summary.total}
              metric={metric}
              countLabel="lot"
              maximum={maximum}
              tone={inventoryTones[index]}
              selected={selected === summary.key}
              disabled={!summary.count}
              onClick={() => setSelected(selected === summary.key ? null : summary.key)}
            />
          ))}
        </div>
      </div>

      <details key={selectedBand?.key ?? "all"} className="mt-4 border-t border-[var(--line)] pt-3">
        <summary className="cursor-pointer text-sm font-semibold text-[var(--ink)]">View lot details</summary>
      <div className="mt-3 flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-baseline justify-between gap-2">
          <div><span className="text-[0.76rem] font-semibold">{tab === "RAW_MATERIAL" ? "Raw material" : "Finished goods"} · {selectedBand?.label || "all ages"}</span> <span className="text-[0.72rem] text-[#666d78]"><b className="text-[#212429]">{formatNumber(visibleKg / 1000, 1)} T</b> · {formatCurrency(visibleValue)} · {visibleRows.length} lot{visibleRows.length === 1 ? "" : "s"}</span></div>
          {selectedBand ? <button type="button" onClick={() => setSelected(null)} className="border-0 bg-transparent px-1 text-xs font-semibold text-[var(--accent)] hover:underline">Clear</button> : <span className="text-xs text-[var(--ink-muted)]">Select an age band to filter</span>}
        </div>
        <div className="mt-1.5 min-h-0 flex-1 overflow-auto">
          <table className="w-full min-w-[650px] border-collapse text-left">
            <caption className="sr-only">Inventory lots by age</caption>
            <thead className="sticky top-0 z-[1] bg-white"><tr>{["Material", "Lot", "Qty", "Value", "Age", "Location", "Status"].map((heading) => <th key={heading} className={`border-b border-[#ededeb] px-3 py-[5px] text-[0.55rem] font-semibold uppercase tracking-[0.09em] text-[#a3a9b3] first:pl-0 ${["Qty", "Value", "Age"].includes(heading) ? "text-right" : "text-left"}`} style={{ borderColor: HAIRLINE }}>{heading}</th>)}</tr></thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.id} className="hover:bg-[#fbfbfa]">
                  <td className="border-b border-[#ededeb] py-1.5 pr-3 text-[0.7rem] font-medium align-top" style={{ borderColor: HAIRLINE }}><b>{row.code}</b><div className="mt-px text-[0.6rem] font-normal text-[#a3a9b3]">{row.itemName}</div></td>
                  <td className="border-b border-[#ededeb] py-1.5 pr-3 text-[0.7rem] align-top" style={{ borderColor: HAIRLINE }}>{row.lot}<div className="mt-px text-[0.6rem] text-[#a3a9b3]">{row.supplier || "Internal stock"}</div></td>
                  <td className="border-b border-[#ededeb] px-3 py-1.5 text-right text-[0.7rem] align-top" style={{ borderColor: HAIRLINE }}>{formatNumber(row.quantityKg)} kg<div className="mt-px text-[0.6rem] text-[#a3a9b3]">{formatCurrency(row.value / Math.max(row.quantityKg, 1))}/kg</div></td>
                  <td className="border-b border-[#ededeb] px-3 py-1.5 text-right text-[0.7rem] align-top" style={{ borderColor: HAIRLINE }}><b>{formatCurrency(row.value)}</b></td>
                  <td className={`border-b border-[#ededeb] px-3 py-1.5 text-right text-[0.7rem] align-top ${row.ageDays > 180 ? "font-semibold text-[#c33d3a]" : row.ageDays > 90 ? "font-semibold text-[#b95f24]" : ""}`} style={{ borderColor: HAIRLINE }}>{row.ageDays} d</td>
                  <td className="border-b border-[#ededeb] px-3 py-1.5 text-[0.7rem] align-top" style={{ borderColor: HAIRLINE }}>{row.location || "—"}</td>
                  <td className="border-b border-[#ededeb] py-1.5 pl-3 text-[0.7rem] align-top" style={{ borderColor: HAIRLINE }}><StatusBadge status={row.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!visibleRows.length && <div className="p-5 text-center text-[0.72rem] text-[#a3a9b3]">No active stock in this ageing bucket.</div>}
        </div>
      </div>
      </details>
    </section>
  );
}

function FinancialAgingCard({ debtors, creditors }: { debtors: FinancialAgingRow[]; creditors: FinancialAgingRow[] }) {
  const [tab, setTab] = useState<"debtor" | "creditor">("debtor");
  const [metric, setMetric] = useState<"amount" | "invoices">("amount");
  const [selected, setSelected] = useState<string | null>(null);
  const rows = tab === "debtor" ? debtors : creditors;
  const unit = tab === "debtor" ? "invoice" : "bill";
  const partyUnit = tab === "debtor" ? "customer" : "supplier";
  const summaries = useMemo(() => summarizeAgingBands(rows, FINANCIAL_AGE_BANDS, (row) => metric === "amount" ? row.outstanding : 1), [metric, rows]);
  const total = rows.reduce((sum, row) => sum + row.outstanding, 0);
  const overdue = rows.filter((row) => row.ageDays > 0).reduce((sum, row) => sum + row.outstanding, 0);
  const notDue = rows.filter((row) => row.ageDays <= 0).reduce((sum, row) => sum + row.outstanding, 0);
  const maximum = Math.max(0, ...summaries.map((summary) => summary.total));
  const selectedBand = FINANCIAL_AGE_BANDS.find((band) => band.key === selected);
  const visibleRows = selectedBand ? rows.filter((row) => rowsMatchBand(row, selectedBand)) : rows;
  const visibleTotal = visibleRows.reduce((sum, row) => sum + row.outstanding, 0);
  const parties = new Set(rows.map((row) => row.party)).size;

  return (
    <section className="flex flex-col overflow-hidden rounded-xl border border-[var(--line)] bg-white p-5" aria-labelledby="financial-aging-heading">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <h2 id="financial-aging-heading" className="text-base font-semibold tracking-[-0.02em]">Financial ageing</h2>
        <div className="ml-auto shrink-0 text-right">
          <div className="text-[1.06rem] font-semibold tracking-[-0.025em]">{formatCurrency(overdue)}</div>
          <div className="text-[0.82rem] font-semibold text-[#c33d3a]">overdue</div>
          <div className="mt-px text-[0.65rem] text-[#a3a9b3]">· +{formatCurrency(notDue)} not due · {rows.length} {unit}s</div>
        </div>
      </div>
      <p className="mt-1 text-sm leading-6 text-[var(--ink-muted)]">Outstanding {tab === "debtor" ? "customer" : "supplier"} balances grouped by days overdue from their due date.</p>

      <div className="mt-[9px] flex gap-4 border-b border-[#ededeb]" style={{ borderColor: HAIRLINE }}>
        {(["debtor", "creditor"] as const).map((value) => (
          <button key={value} type="button" onClick={() => { setTab(value); setSelected(null); }} className={`border-b-2 px-0.5 pb-[7px] text-[0.75rem] font-semibold ${tab === value ? "border-[#212429] text-[#212429]" : "border-transparent text-[#a3a9b3]"}`}>{value === "debtor" ? "Debtors" : "Creditors"}</button>
        ))}
      </div>

      <div className="mt-2 flex min-h-[22px] items-center justify-between gap-2">
        <span className="text-[0.65rem] text-[#a3a9b3]">{tab === "debtor" ? "Receivable" : "Payable"} · total <b className="text-[#212429]">{formatCurrency(total)}</b> · {parties} {partyUnit}{parties === 1 ? "" : "s"}</span>
        <div className="flex shrink-0 items-center gap-1.5 text-[0.63rem] font-semibold text-[#a3a9b3]">
          View by
          <span className="flex gap-0.5 rounded-full border border-[#ededeb] bg-[#f6f6f4] p-0.5" style={{ borderColor: HAIRLINE }}>
            {(["amount", "invoices"] as const).map((value) => <button key={value} type="button" onClick={() => setMetric(value)} className={`rounded-full px-2.5 py-[3px] text-[0.63rem] font-semibold ${metric === value ? "bg-[#2e3238] text-white" : "text-[#a3a9b3]"}`}>{value === "amount" ? "Amount" : "Invoices"}</button>)}
          </span>
        </div>
      </div>

      <div className="mt-2">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {summaries.map((summary, index) => (
            <BandButton
              key={summary.key}
              band={summary}
              count={summary.count}
              total={summary.total}
              metric={metric}
              countLabel={unit}
              maximum={maximum}
              tone={financialTones[index]}
              selected={selected === summary.key}
              disabled={!summary.count}
              onClick={() => setSelected(selected === summary.key ? null : summary.key)}
            />
          ))}
        </div>
      </div>

      <details key={selectedBand?.key ?? "all"} className="mt-4 border-t border-[var(--line)] pt-3">
        <summary className="cursor-pointer text-sm font-semibold text-[var(--ink)]">View balance details</summary>
      <div className="mt-3 flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-baseline justify-between gap-2">
          <div><span className="text-[0.76rem] font-semibold">{tab === "debtor" ? "Debtors" : "Creditors"} · {selectedBand?.label || "all"}{selectedBand && selectedBand.key !== "not-due" ? " overdue" : ""}</span> <span className="text-[0.72rem] text-[#666d78]"><b className="text-[#212429]">{formatCurrency(visibleTotal)}</b> · {visibleRows.length} {unit}{visibleRows.length === 1 ? "" : "s"} · {new Set(visibleRows.map((row) => row.party)).size} {partyUnit}{new Set(visibleRows.map((row) => row.party)).size === 1 ? "" : "s"}</span></div>
          {selectedBand ? <button type="button" onClick={() => setSelected(null)} className="border-0 bg-transparent px-1 text-xs font-semibold text-[var(--accent)] hover:underline">Clear</button> : <span className="text-xs text-[var(--ink-muted)]">Select an age band to filter</span>}
        </div>
        <div className="mt-1.5 min-h-0 flex-1 overflow-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <caption className="sr-only">Financial aging rows</caption>
            <thead className="sticky top-0 z-[1] bg-white"><tr>{[tab === "debtor" ? "Customer" : "Supplier", tab === "debtor" ? "Invoice" : "PO", "Due", "Outstanding", "Overdue", "Status"].map((heading) => <th key={heading} className={`border-b border-[#ededeb] px-3 py-[5px] text-[0.55rem] font-semibold uppercase tracking-[0.09em] text-[#a3a9b3] first:pl-0 ${["Outstanding", "Overdue"].includes(heading) ? "text-right" : "text-left"}`} style={{ borderColor: HAIRLINE }}>{heading}</th>)}</tr></thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.id} className="hover:bg-[#fbfbfa]">
                  <td className="border-b border-[#ededeb] py-1.5 pr-3 text-[0.7rem] font-medium align-top" style={{ borderColor: HAIRLINE }}><b>{row.party}</b><div className="mt-px text-[0.6rem] font-normal text-[#a3a9b3]">{row.partyCode}</div></td>
                  <td className="border-b border-[#ededeb] py-1.5 pr-3 text-[0.7rem] align-top" style={{ borderColor: HAIRLINE }}>{row.document}<div className="mt-px text-[0.6rem] text-[#a3a9b3]">{row.detail}</div></td>
                  <td className="border-b border-[#ededeb] px-3 py-1.5 text-[0.7rem] align-top" style={{ borderColor: HAIRLINE }}>{formatDate(row.dueDate)}</td>
                  <td className="border-b border-[#ededeb] px-3 py-1.5 text-right text-[0.7rem] align-top" style={{ borderColor: HAIRLINE }}><b>{formatCurrency(row.outstanding)}</b></td>
                  <td className={`border-b border-[#ededeb] px-3 py-1.5 text-right text-[0.7rem] align-top ${row.ageDays > 180 ? "font-semibold text-[#c33d3a]" : row.ageDays > 90 ? "font-semibold text-[#b95f24]" : ""}`} style={{ borderColor: HAIRLINE }}>{row.ageDays <= 0 ? `in ${Math.abs(row.ageDays)} d` : `${row.ageDays} d`}</td>
                  <td className="border-b border-[#ededeb] py-1.5 pl-3 text-[0.7rem] align-top" style={{ borderColor: HAIRLINE }}><StatusBadge status={row.ageDays > 0 && row.status === "OPEN" ? "Overdue" : humanizeStatus(row.status)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!visibleRows.length && <div className="p-5 text-center text-[0.72rem] text-[#a3a9b3]">Nothing outstanding in this ageing bucket.</div>}
        </div>
      </div>
      </details>
    </section>
  );
}

export function ExecutiveDashboardAging({
  inventoryRows,
  debtors,
  creditors,
}: {
  inventoryRows: InventoryAgingRow[];
  debtors: FinancialAgingRow[];
  creditors: FinancialAgingRow[];
}) {
  const [view, setView] = useState<"inventory" | "financial">("inventory");

  return (
    <section className="col-span-full" aria-label="Ageing analysis">
      <div className="mb-3 flex items-center justify-between gap-4">
        <div>
          <h2 className="m-0 text-lg font-semibold tracking-[-0.025em]">Ageing exposure</h2>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">Review one ledger at a time; select a band only when you need the underlying records.</p>
        </div>
        <div className="flex rounded-lg border border-[var(--line)] bg-white p-1" role="tablist" aria-label="Ageing ledger">
          {(["inventory", "financial"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={view === value}
              onClick={() => setView(value)}
              className={`min-h-9 rounded-md px-3 text-sm font-semibold ${view === value ? "bg-[var(--rail)] text-white" : "text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"}`}
            >
              {value === "inventory" ? "Inventory" : "Financial"}
            </button>
          ))}
        </div>
      </div>
      {view === "inventory" ? <InventoryAgingCard rows={inventoryRows} /> : <FinancialAgingCard debtors={debtors} creditors={creditors} />}
    </section>
  );
}
